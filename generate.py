import os
import json
import datetime
import shutil

BLOG_META = {}


def determine_markdown_file(file_name):
    return os.path.splitext(file_name)[1] == '.md'


def get_meta_time(file_name):
    """Read the optional updated_at timestamp from data/db.json blog_meta."""
    entry = BLOG_META.get(file_name)
    if not isinstance(entry, dict):
        return None
    stamp = entry.get('updated_at') or entry.get('created_at')
    if not stamp:
        return None
    try:
        dt = datetime.datetime.fromisoformat(str(stamp).replace('Z', '+00:00'))
        return int(dt.timestamp() + 0.5)
    except (TypeError, ValueError):
        return None


def get_modify_time(file_path, file_name=None):
    # When built from the private GitHub database, blog_meta is authoritative
    # for article dates. Fall back to filesystem mtime for local builds.
    meta_time = get_meta_time(file_name) if file_name else None
    if meta_time is not None:
        return meta_time
    return int(os.path.getmtime(file_path) + 0.5)

def split_file_name(file_name):
    return os.path.splitext(file_name)[0]

def get_title_and_abstract(file_path):
    title = None
    abstract = None
    with open(file_path, 'r', encoding='utf-8') as f:
        for line in f.readlines():
            if title is not None:
                line = line.strip()
                if len(line) == 0:
                    pass
                elif ord(line[0]) in (33, 35, 40, 45, 46, 58, 91):
                    pass
                elif len(line) > 120:
                    abstract = line[:120] + '...'
                else:
                    abstract = line
            if line[:2]=='# ':
                title = line[2:].strip()
            if title is not None and abstract is not None:
                break
    return title if title else "", abstract if abstract else ""

def mywalk(directory, append_pointer, header, copy_target):
    for current_path, sub_paths, files in os.walk(directory):
        for file in files:
            file_path = os.path.join(current_path, file)
            if determine_markdown_file(file):
                title, abstract = get_title_and_abstract(file_path)
                last_edit_time = get_modify_time(file_path, file)
                append_pointer.append({
                    'name': file,
                    'path': f"{header}_{split_file_name(file).replace(' ','_')}.json",
                    'lastedittime': last_edit_time ,
                    'title': title,
                    'abstract': abstract,
                    'size': os.path.getsize(file_path),
                })
                with open(file_path,'r',encoding='utf-8') as fp:
                    content = fp.read()
                output_target = os.path.join(copy_target, f"{header}_{split_file_name(file).replace(' ','_')}.json")
                with open(output_target,'w',encoding='utf-8') as fp:
                    fp.write(json.dumps({'data':content}))
        
        for path in sub_paths:
            path_path = os.path.join(current_path, path)
            new_append_pointer = []
            append_pointer.append({
                'name': path,
                'path': '',
                'lastedittime': get_modify_time(path_path),
                'size': -1,
                'children': new_append_pointer,
            })
            mywalk(path_path, new_append_pointer, f"{header}_{path.replace(' ','_')}", copy_target)
        break

root = os.path.abspath(os.environ.get('BLOG_DIR', './blog'))
copy_target = os.path.abspath(os.environ.get('PUBLIC_DIR', 'public'))
uploads_source = os.environ.get('BLOG_UPLOADS_DIR')
uploads_target = os.path.join(copy_target, 'uploads')

meta_file = os.environ.get('BLOG_META_FILE')
if meta_file and os.path.exists(meta_file):
    with open(meta_file, 'r', encoding='utf-8') as meta_fp:
        meta_db = json.load(meta_fp)
    if isinstance(meta_db, dict) and isinstance(meta_db.get('blog_meta'), dict):
        BLOG_META = meta_db['blog_meta']

# clean
protect_file_list = ('favicon.ico', 'index.html', '404.html', 'musics.json', 'musiccovers')
for files in os.walk(copy_target):
    files = files[2]; break

for rm_file in files:
    if rm_file not in protect_file_list:
        os.remove(os.path.join(copy_target, rm_file))

# copy uploaded attachments before building the static map
shutil.rmtree(uploads_target, ignore_errors=True)
if uploads_source and os.path.isdir(uploads_source):
    shutil.copytree(uploads_source, uploads_target)

# copy
root_struct = []
append_pointer = root_struct
mywalk(root, root_struct, 'desktop', copy_target)
with open(os.path.join(copy_target, 'map.json'),'w',encoding='utf-8') as f:
    f.write(json.dumps(root_struct))