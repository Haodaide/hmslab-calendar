"""Add the HMSlab-only rules to an exported current ruleset without replacing it.

Usage: python tools/merge_firestore_rules.py path/to/current.rules
Output is ignored by Git because the shared project's rules may contain private metadata.
"""
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
existing = Path(sys.argv[1]).read_text(encoding='utf-8')
addition = (root / 'firestore.rules').read_text(encoding='utf-8')
header = 'match /databases/{database}/documents {'
if existing.count(header) != 1 or addition.count(header) != 1:
    raise SystemExit('Expected exactly one Firestore document rules block.')
if '/hmslabCalendar/' in existing:
    raise SystemExit('HMSlab rules already exist; review them before replacing anything.')
if re.search(r'match\s+/[^\n]*\{[^}]*=\*\*\}', existing):
    raise SystemExit('Existing recursive match needs manual review for overlapping access.')
end = re.search(r'\n  }\s*\n}\s*$', existing)
if not end:
    raise SystemExit('Could not safely locate the existing document rules block end.')
body = addition.split(header, 1)[1]
body = re.sub(r'\n  }\s*\n}\s*$', '', body)
candidate = existing[:end.start()] + '\n\n    // HMSlab Calendar: isolated per-account workspace.\n' + body + existing[end.start():]
output = root / '.tmp/firestore.merged.rules'
output.parent.mkdir(exist_ok=True)
output.write_text(candidate, encoding='utf-8')
assert candidate.replace('\n\n    // HMSlab Calendar: isolated per-account workspace.\n' + body, '', 1) == existing
print('Preserved all original rules; added HMSlab rules:', output)
