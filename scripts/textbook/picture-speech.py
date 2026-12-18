"""Generate private English pronunciation samples on Windows with SAPI and FFmpeg.

python picture-speech.py manuscript.json NEW_FOLDER
Then pass --speech NEW_FOLDER to picture-draft.py with --book. Speech requires
separate listening and rights review. No existing folder is overwritten.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile


def sha(data):
    return hashlib.sha256(data).hexdigest()


SPEAK = r"""
$ErrorActionPreference='Stop'
$voice = New-Object -ComObject SAPI.SpVoice
$voice.Voice = $voice.GetVoices('Language=409').Item(0)
if ($voice.Voice.GetDescription() -notmatch 'Zira') { throw 'Missing US English Zira voice' }
$voice.Rate = -2
foreach ($entry in (Get-Content -LiteralPath ./words.json -Raw -Encoding UTF8 | ConvertFrom-Json)) {
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Format.Type = 22
    $stream.Open((Join-Path $PWD.Path ($entry.key + '.wav')), 3, $false)
    try {
        $voice.AudioOutputStream = $stream
        [void]$voice.Speak($entry.word, 16)
    } finally {
        $stream.Close()
    }
}
"""


def generate(manuscript, output):
    groups = json.loads(manuscript.read_bytes())['groups']
    words = [entry['word'].strip() for group in groups for entry in group['entries']]
    if not words or any(not word or len(word) > 100 or not word.isprintable() for word in words):
        raise ValueError('Missing or invalid headword')
    entries = [dict(key=sha(word.encode()), word=word) for word in dict.fromkeys(words)]
    output.mkdir()
    digests = {}
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / 'words.json').write_text(json.dumps(entries), encoding='utf8')
        subprocess.run(['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', SPEAK],
                       cwd=root, check=True)
        for i in range(0, len(entries), 16):
            batch = entries[i:i+16]
            cmd = ['ffmpeg', '-nostdin', '-loglevel', 'error', '-filter_threads', '1']
            for row in batch:
                cmd.extend(['-threads', '1', '-i', str(root / (row['key'] + '.wav'))])
            files = {}
            for j, row in enumerate(batch):
                key = row['key']
                files[key] = output / ('full-' + key + '.mp3')
                cmd.extend(['-map', str(j), '-threads', '1', '-codec:a', 'libmp3lame',
                            '-b:a', '80k', str(files[key])])
            subprocess.run(cmd, check=True)
            for key, path in files.items():
                raw = path.read_bytes()
                if not 1800 <= len(raw) <= 150000:
                    raise ValueError('Unexpected speech duration or file size')
                digests[key] = sha(raw)
    with (output / 'digests.json').open('x', encoding='utf8') as f:
        json.dump(digests, f)
    print('Generated', len(digests), 'unreviewed speech samples')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manuscript', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    generate(args.manuscript, args.output)
