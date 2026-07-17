import sys
import collections

lines = collections.deque(maxlen=100)

def trace_calls(frame, event, arg):
    if event == "line":
        filename = frame.f_code.co_filename
        if "sqlalchemy" not in filename and "importlib" not in filename:
            lines.append(f"{filename}:{frame.f_lineno}")
    return trace_calls

sys.settrace(trace_calls)

try:
    import db.base
except Exception as e:
    print(e)

sys.settrace(None)
for line in lines:
    print(line)
