#!/usr/bin/env python3
"""Start a release using the captured live environment/mounts without logging secrets."""
import os
import json
import subprocess
import sys

snapshot, name, image, network, port, restart, release = sys.argv[1:]
with open(snapshot, encoding='utf-8') as handle:
    previous = json.load(handle)[0]
args = (['docker', 'create'] if os.environ.get('DEPLOY_CREATE_ONLY') == '1' else ['docker', 'run', '-d']) + ['--name', name, '--network', network,
        '--restart', restart, '-p', f'127.0.0.1:{port}:3000',
        '--label', f'com.cnerd.release={release}']
if os.environ.get('DEPLOY_SERVICE_ALIAS'):
    args.extend(['--network-alias', os.environ['DEPLOY_SERVICE_ALIAS']])
environment = dict(item.split('=', 1) for item in previous['Config'].get('Env', []))
environment.update(NODE_ENV='production', PORT='3000', LISTEN_HOST='0.0.0.0')
for key, value in environment.items():
    args.extend(['-e', f'{key}={value}'])
for mount in previous.get('Mounts', []):
    if mount['Type'] == 'bind':
        args.extend(['--mount', f"type=bind,src={mount['Source']},dst={mount['Destination']}" + (',readonly' if not mount['RW'] else '')])
    elif mount['Type'] == 'volume':
        args.extend(['--mount', f"type=volume,src={mount['Name']},dst={mount['Destination']}" + (',readonly' if not mount['RW'] else '')])
    else:
        raise SystemExit('Unsupported live mount type; reconcile deployment before cutover.')
limits = previous['HostConfig']
if limits.get('Memory'):
    args.extend(['--memory', str(limits['Memory'])])
if limits.get('NanoCpus'):
    args.extend(['--cpus', str(limits['NanoCpus'] / 1e9)])
args.append(image)
try:
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL)
except subprocess.CalledProcessError as error:
    raise SystemExit(f'Container launch failed (exit {error.returncode}); inspect Docker status without printing environment values.') from None
