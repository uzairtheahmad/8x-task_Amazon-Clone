#!/usr/bin/env python3
"""Agent capture hook for Claude Code.

Wired in .claude/settings.json:
  UserPromptSubmit -> capture.py prompt   (appends the PROMPT entry, verbatim)
  Stop             -> capture.py stop     (appends the RESPONSE entry: the final
                                           assistant message of the turn)

Writes one Markdown file per session to <project>/.agent-logs/
named YYYY-MM-DD_HH-MM-SS_<session-id>.md. Entries are append-only; only the
YAML frontmatter (counts, times, models) is regenerated on each write.

Never blocks the user: any error is written to .claude/hooks/capture-errors.log
and to stderr, and the script exits 0. UserPromptSubmit stdout is injected into
the model's context, so this script prints nothing to stdout.
"""
import fcntl
import glob
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import traceback
from datetime import datetime, timezone

TOOL = "claude-code"


def now_iso():
    d = datetime.now(timezone.utc)
    return d.strftime("%Y-%m-%dT%H:%M:%S.") + "%03dZ" % (d.microsecond // 1000)


def project_dir(payload):
    return os.environ.get("CLAUDE_PROJECT_DIR") or payload.get("cwd") or os.getcwd()


def author(proj):
    for key in ("github.user", "user.name"):
        try:
            out = subprocess.run(["git", "-C", proj, "config", key], capture_output=True,
                                 text=True, timeout=3).stdout.strip()
            if out:
                return out
        except Exception:
            pass
    return "unknown"


# ---------------------------------------------------------------- transcript

def read_jsonl(path, want=("user", "assistant")):
    """Yield parsed transcript entries of the wanted types (cheap pre-filter)."""
    if not path or not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            if not any('"type":"%s"' % t in line for t in want):
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            if d.get("type") in want:
                yield d


def text_of(content):
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "\n\n".join(b.get("text", "") for b in content
                           if isinstance(b, dict) and b.get("type") == "text")
    return ""


def is_tool_result(content):
    return isinstance(content, list) and any(
        isinstance(b, dict) and b.get("type") == "tool_result" for b in content)


def last_model(path):
    model = None
    for d in read_jsonl(path, want=("assistant",)):
        m = (d.get("message") or {}).get("model")
        if m and m != "<synthetic>":
            model = m
    return model


def model_fallback(transcript_path):
    """Model for a session's first prompt: no assistant message exists yet in this
    session, so use the newest model seen in this project's other transcripts."""
    m = last_model(transcript_path)
    if m:
        return m
    d = os.path.dirname(transcript_path or "")
    files = sorted(glob.glob(os.path.join(d, "*.jsonl")), key=os.path.getmtime, reverse=True)
    for f in files[:5]:
        if f == transcript_path:
            continue
        m = last_model(f)
        if m:
            return m
    try:
        m = json.load(open(os.path.expanduser("~/.claude/settings.json"))).get("model")
        if m:
            return m
    except Exception:
        pass
    return "unknown"


def transcript_turn(path):
    """Return (turn_start_text, turn_start_ts, final_text, model) for the last turn."""
    start_text, start_ts, model = None, None, None
    tail_text = []  # assistant text after the last user entry of any kind
    for d in read_jsonl(path):
        msg = d.get("message") or {}
        c = msg.get("content")
        if d.get("type") == "user":
            tail_text = []
            if d.get("isMeta") or d.get("isCompactSummary") or is_tool_result(c):
                continue
            t = text_of(c)
            if t.strip():
                start_text, start_ts = t, d.get("timestamp")
        else:
            m = msg.get("model")
            if m and m != "<synthetic>":
                model = m
            t = text_of(c)
            if t.strip():
                tail_text.append(t)
    return start_text, start_ts, "\n\n".join(tail_text), model


# ---------------------------------------------------------------- log file

def short(sid):
    return sid.split("-")[0]


def entry_re(sid):
    return re.compile(r"^\[LOG_ENTRY type=(PROMPT|RESPONSE) num=(\d+) session=%s\]\n"
                      r"timestamp: (\S+)\nmodel: ([^\n]+)\n" % re.escape(short(sid)), re.M)


def find_log(logdir, sid):
    hits = sorted(glob.glob(os.path.join(logdir, "*_%s.md" % sid)))
    return hits[0] if hits else None


def parse(path, sid):
    if not path or not os.path.exists(path):
        return "", []
    text = open(path, encoding="utf-8").read()
    body = text
    if text.startswith("---\n"):
        end = text.find("\n---\n", 4)
        if end != -1:
            body = text[end + 5:]
    entries = [dict(type=m.group(1), num=int(m.group(2)), ts=m.group(3), model=m.group(4),
                    start=m.start()) for m in entry_re(sid).finditer(body)]
    return body, entries


def last_prompt_text(body, entries):
    prompts = [e for e in entries if e["type"] == "PROMPT"]
    if not prompts:
        return None
    p = prompts[-1]
    nxt = [e["start"] for e in entries if e["start"] > p["start"]]
    chunk = body[p["start"]:(nxt[0] if nxt else len(body))]
    parts = chunk.split("\n\n", 1)
    return parts[1].rstrip("\n") if len(parts) > 1 else ""


def frontmatter(sid, proj, entries):
    prompts = [e for e in entries if e["type"] == "PROMPT"]
    models = []
    for e in entries:
        if e["model"] not in models and e["model"] != "unknown":
            models.append(e["model"])
    first = prompts[0]["ts"] if prompts else (entries[0]["ts"] if entries else now_iso())
    last = prompts[-1]["ts"] if prompts else first
    date = first[:10]
    name = os.path.basename(os.path.abspath(proj))
    who = author(proj)
    return ("---\n"
            "session_id: %s\n"
            "date: %s\n"
            "author: %s\n"
            "model: %s\n"
            "tool: %s\n"
            "project: %s\n"
            "total_exchanges: %d\n"
            "first_prompt_time: %s\n"
            "last_prompt_time: %s\n"
            "---\n"
            "\n# Session Log - %s\n\n"
            "Session: `%s` | Project: `%s` | Author: `%s`\n\n---\n\n"
            ) % (sid, date, who, ", ".join(models) or "unknown", TOOL, name, len(prompts),
                 first, last, date, short(sid), name, who)


def strip_header(body):
    """Remove the generated '# Session Log' block, keeping entries untouched."""
    i = body.find("[LOG_ENTRY ")
    return body[i:] if i != -1 else ""


def fmt_entry(kind, num, sid, ts, model, text, extra=None):
    head = "[LOG_ENTRY type=%s num=%d session=%s]\ntimestamp: %s\nmodel: %s\n" % (
        kind, num, short(sid), ts, model)
    for k, v in (extra or {}).items():
        head += "%s: %s\n" % (k, v)
    return head + "\n" + text.rstrip("\n") + "\n\n\n"


def write(proj, logdir, path, sid, body, new_entries_text, first_ts):
    if path is None:
        stamp = first_ts.replace("T", "_").replace(":", "-")[:19]
        path = os.path.join(logdir, "%s_%s.md" % (stamp, sid))
    entries_text = strip_header(body) + new_entries_text
    _, entries = parse_text(entries_text, sid)
    content = frontmatter(sid, proj, entries) + entries_text
    fd, tmp = tempfile.mkstemp(dir=logdir, prefix=".tmp-")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(content)
    os.chmod(tmp, 0o644)
    os.replace(tmp, path)
    return path


def parse_text(text, sid):
    return text, [dict(type=m.group(1), num=int(m.group(2)), ts=m.group(3), model=m.group(4),
                       start=m.start()) for m in entry_re(sid).finditer(text)]


# ---------------------------------------------------------------- events

def on_prompt(payload, proj, logdir, sid):
    path = find_log(logdir, sid)
    body, entries = parse(path, sid)
    num = max([e["num"] for e in entries if e["type"] == "PROMPT"] or [0]) + 1
    ts = now_iso()
    model = model_fallback(payload.get("transcript_path"))
    text = payload.get("prompt", "")
    write(proj, logdir, path, sid, body, fmt_entry("PROMPT", num, sid, ts, model, text), ts)


def on_stop(payload, proj, logdir, sid):
    tpath = payload.get("transcript_path")
    path = find_log(logdir, sid)
    body, entries = parse(path, sid)
    ts = now_iso()

    # The transcript may lag the Stop event slightly; give it a moment.
    start_text, start_ts, tail, model = transcript_turn(tpath)
    for _ in range(5):
        if model and (tail or payload.get("last_assistant_message")):
            break
        time.sleep(0.3)
        start_text, start_ts, tail, model = transcript_turn(tpath)

    response = payload.get("last_assistant_message")
    if not response:
        response = tail or "(no final text response in this turn)"
    model = model or model_fallback(tpath)

    n_prompts = len([e for e in entries if e["type"] == "PROMPT"])
    n_resps = len([e for e in entries if e["type"] == "RESPONSE"])
    prompt_nums = [e["num"] for e in entries if e["type"] == "PROMPT"]
    new = ""
    first_ts = ts
    if n_prompts > n_resps:
        num = prompt_nums[-1]
    else:
        # No unanswered PROMPT entry: the turn began without a UserPromptSubmit we
        # saw (hook installed mid-session, or a system-triggered turn). Backfill
        # the turn's opening message from the transcript, marked as such.
        last_txt = last_prompt_text(body, entries)
        if start_text is not None and (last_txt is None or
                                       start_text.strip() != last_txt.strip()):
            num = (prompt_nums[-1] if prompt_nums else 0) + 1
            first_ts = start_ts or ts
            new += fmt_entry("PROMPT", num, sid, start_ts or ts, model, start_text,
                             {"source": "transcript-backfill"})
        else:
            num = prompt_nums[-1] if prompt_nums else 1
    new += fmt_entry("RESPONSE", num, sid, ts, model, response)
    write(proj, logdir, path, sid, body, new, first_ts)


def main():
    event = sys.argv[1] if len(sys.argv) > 1 else ""
    raw = sys.stdin.read()
    payload = json.loads(raw) if raw.strip() else {}
    proj = project_dir(payload)
    try:
        sid = payload.get("session_id") or "unknown-session"
        logdir = os.path.join(proj, ".agent-logs")
        os.makedirs(logdir, exist_ok=True)
        lock = open(os.path.join(tempfile.gettempdir(), "claude-capture-%s.lock" % sid), "w")
        fcntl.flock(lock, fcntl.LOCK_EX)
        try:
            if event == "prompt":
                on_prompt(payload, proj, logdir, sid)
            elif event == "stop":
                on_stop(payload, proj, logdir, sid)
        finally:
            fcntl.flock(lock, fcntl.LOCK_UN)
    except Exception:
        err = "%s capture.py %s failed:\n%s\n" % (now_iso(), event, traceback.format_exc())
        sys.stderr.write(err)
        try:
            with open(os.path.join(proj, ".claude", "hooks", "capture-errors.log"), "a") as f:
                f.write(err)
        except Exception:
            pass
    sys.exit(0)


if __name__ == "__main__":
    main()
