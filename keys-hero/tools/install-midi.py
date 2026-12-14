#!/usr/bin/env python3
"""Build a local Keys Hero MIDI library from the user's own copies.

Only exact SHA-256 matches for the known arrangements are accepted here.
Use Vincular MIDI in the app to keep a different performance of a song.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tarfile
import tempfile

HERE = Path(__file__).resolve().parent
MAC_MIDI = Path.home() / 'Library' / 'Application Support' / 'Keys Hero' / 'MIDI'
LIMIT = 4 * 1024 * 1024
CREDITS = """Keys Hero
O arquivo sources.json identifica a origem e a versão de cada arranjo.
Os arquivos de estudo são acompanhamentos instrumentais das cifras do Keys Hero.

Lakh MIDI Dataset v0.1, Colin Raffel
https://colinraffel.com/projects/lmd/
Creative Commons Attribution 4.0 International
https://creativecommons.org/licenses/by/4.0/
Colin Raffel, Learning-Based Methods for Comparing Sequences, with Applications
to Audio-to-MIDI Alignment and Matching. PhD thesis, Columbia University, 2016.
https://colinraffel.com/publications/thesis.pdf
The selected files are unmodified. The player adjusts playback volume and
repairs excessive unclosed notes only for entries flagged in sources.json.
It skips explicitly flagged duplicate layers and non-musical tracks.
For Solar, Fixação and Rapunzel, the player approximates percussion sounds
outside the sound bank using the per-file drumMap in sources.json. It
preserves the original MIDI files, timing and note velocities.
Individual works and arrangements may have different rights holders.

Weimar Jazz Database / Jazzomat Research Project
https://jazzomat.hfm-weimar.de/dbformat/dbcontent.html
Open Data Commons Open Database License
https://opendatacommons.org/licenses/odbl/1-0/

Time (Inception), música de Hans Zimmer. Arranjo didático de 76 compassos
publicado pela Junta de Andalucía no EDEA. Licença CC BY-NC-SA 4.0.
https://creativecommons.org/licenses/by-nc-sa/4.0/
O link para o recurso está em sources.json. O arquivo é preservado e o
player ajusta a reprodução de 100 para 66 bpm.

Partituras Guitar Pro convertidas para MIDI com alphaTab, versão 1.9.
https://www.alphatab.net/
Cool Blues usa a transcrição do solo por Jeff McGregor no OpenJazzBook.

As demais fontes constam em sources.json. Mantenha os créditos das partituras
e dos arquivos originais. A instalação não concede direitos de redistribuição.
"""


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write_atomic(folder, name, data):
    target = folder / name
    if target.is_symlink():
        raise ValueError('Link simbólico inesperado em ' + str(target))
    with tempfile.NamedTemporaryFile(dir=folder, delete=False) as temp:
        temp.write(data)
    try:
        os.replace(temp.name, target)
    finally:
        Path(temp.name).unlink(missing_ok=True)


def import_files(records, folder, archive, local):
    if folder.is_symlink():
        raise ValueError('Selecione uma pasta de destino local.')
    folder.mkdir(parents=True, exist_ok=True)
    index = folder / 'sources.json'
    if index.is_symlink():
        raise ValueError('O catálogo local é um link simbólico.')
    previous = json.loads(index.read_text(encoding='utf-8')) if index.exists() else {}
    result = previous.copy()
    wanted = {}
    skipped = set()
    studies = []
    installed = set()
    for song, row in records.items():
        if not re.fullmatch('[a-z0-9-]{1,100}', song):
            raise ValueError('Identificador inválido')
        sha = row['sha256']
        if sha in wanted or not re.fullmatch('[a-f0-9]{64}', sha):
            raise ValueError('SHA-256 inválido ou repetido em ' + song)
        if row.get('md5'):
            row.update(source='Lakh MIDI Dataset', url='https://colinraffel.com/projects/lmd/')
        if row.get('study'):
            row.update(source='Keys Hero')
            studies.append(song)
        wanted[sha] = song

    def accept(data):
        song = wanted.get(digest(data))
        if not song or song in installed or song in skipped or not data.startswith(b'MThd'):
            return
        target = folder / (song + '.mid')
        if target.is_symlink() or (target.exists() and (
                not target.is_file() or target.stat().st_size > LIMIT or target.read_bytes() != data)):
            skipped.add(song)
            return
        if not target.exists():
            # Exclusive creation protects arrangements copied by the user.
            with target.open('xb') as out:
                out.write(data)
        previous_row = previous.get(song, {})
        if previous_row.get('sha256') != records[song]['sha256']:
            previous_row = {}
        result[song] = {**previous_row, **records[song]}
        installed.add(song)

    # Generate only explicitly labelled studies. Refuse any that no longer
    # correspond to the reviewed score, even if their filenames match.
    with tempfile.TemporaryDirectory() as scratch:
        choices = Path(scratch) / 'selection.json'
        choices.write_text(json.dumps(studies), encoding='utf-8')
        subprocess.run(['node', str(HERE / 'write-study-midi.js'), str(choices), scratch], check=True)
        for song in studies:
            data = (Path(scratch) / (song + '.mid')).read_bytes()
            if digest(data) != records[song]['sha256']:
                raise ValueError('Cifra ou arranjo alterado em ' + song)
            accept(data)

    def read_local(candidate):
        if not candidate.is_symlink() and candidate.is_file() and candidate.stat().st_size <= LIMIT:
            accept(candidate.read_bytes())

    for song in records:
        read_local(folder / (song + '.mid'))
    if local:
        for f in local.rglob('*'):
            if f.suffix.lower() in ('.mid', '.midi', '.kar'):
                read_local(f)
    if archive:
        # Stream the original dataset. Never extract archive paths or links.
        hashes = {row['md5'] for song, row in records.items() if 'md5' in row and song not in installed}
        if hashes:
            with tarfile.open(archive, mode='r|gz', bufsize=1024 * 1024) as stream:
                for item in stream:
                    if not item.isfile() or not 14 <= item.size <= LIMIT:
                        continue
                    name = Path(item.name)
                    if name.suffix.lower() != '.mid' or name.stem not in hashes:
                        continue
                    with stream.extractfile(item) as f:
                        accept(f.read())
    credits = folder / 'CREDITS.txt'
    if not credits.exists() and not credits.is_symlink():
        write_atomic(folder, credits.name, CREDITS.encode('utf-8'))
    payload = json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True) + '\n'
    write_atomic(folder, index.name, payload.encode('utf-8'))
    n = len(installed.intersection(studies))
    print(f'{len(installed)} de {len(records)} disponíveis em {folder}')
    converted = sum(bool(records[song].get('fromScore')) for song in installed)
    print(f'{len(installed) - n - converted} MIDIs externos, {converted} partituras e {n} estudos.')
    if skipped:
        print('Arquivos existentes preservados em ' + ', '.join(sorted(skipped)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--lakh', type=Path, help='Original lmd_full.tar.gz archive')
    parser.add_argument('--from-dir', type=Path, help='Folder of legally obtained MIDI files')
    parser.add_argument('--target', type=Path, default=MAC_MIDI, help='Local MIDI directory')
    args = parser.parse_args()
    if args.lakh and not args.lakh.is_file():
        parser.error('Arquivo Lakh não encontrado.')
    if args.from_dir and not args.from_dir.is_dir():
        parser.error('Pasta de arranjos não encontrada.')
    records = json.loads((HERE / 'midi-catalog.json').read_text(encoding='utf-8'))
    import_files(records, args.target, args.lakh, args.from_dir)


if __name__ == '__main__':
    main()
