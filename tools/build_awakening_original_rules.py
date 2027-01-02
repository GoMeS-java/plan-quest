#!/usr/bin/env python3
"""Produce private RTDB rules for the newly provisioned single-owner project.
Never checks in owner email, deploys or modifies old rules.
"""
import argparse,json,re
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--owner',required=True)
p.add_argument('--output',type=Path,required=True)
a=p.parse_args()
if not re.fullmatch(r'[A-Za-z0-9._+\-]+@[A-Za-z0-9.\-]+',a.owner):
    p.error('invalid owner email')
root=Path(__file__).resolve().parents[1]
base=json.loads((root/'cloud/database.rules.json').read_text())
vault=base['rules']['vaults']['$uid']
owner="auth != null && auth.uid === $uid && auth.token.email === "+json.dumps(a.owner)+" && auth.token.email_verified === true && auth.token.firebase.sign_in_provider === 'google.com'"
for key in ('.read','.write'):
    assert vault[key].startswith('auth != null && auth.uid === $uid')
    vault[key]=vault[key].replace('auth != null && auth.uid === $uid', '('+owner+')',1)
result={'rules':{'.read':False,'.write':False,'originalAwakeningV2':{'$uid':vault},'ownerSetup':{'.read':owner.replace('auth.uid === $uid && ',''),'.write':False}}}
a.output.write_text(json.dumps(result,indent=2)+'\n')
