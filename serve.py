"""Local project view with an origin-checked text editor. Agent writes use MCP or CLI."""
import http.server as http
import pathlib, sys, json, mimetypes, threading, urllib.parse, time
ROOT = pathlib.Path(__file__).resolve().parent
UI = ROOT/'ui'
DIST = UI/'dist'
sys.path.insert(0, str(ROOT/'backend'))
from paths import HOME
PORT = 47833
HOST = '127.0.0.1'
lock = threading.Lock()


def research_brief(task):
    """Never send a replaceable partial list without marking its original size."""
    from research import compact_study
    count = len(task.get('custom_fields', ()))
    if not count:
        return task
    brief = compact_study(task.copy())
    if len(brief['custom_fields']) != count:
        brief['full_field_count'] = count
    return brief


def model(query, project=None):
    with lock:
        if project is not None:
            import projects
            projects.select_project(project)
        import store
        if 'record' in query:
            # One complete task, never combined with the snapshot ETag.
            return {'project': project, 'task': store.query(task_id=query['record'][0])['task']}
        if 'journal' in query:
            import commands
            with store.transaction() as db:
                rows = db.execute("""SELECT * FROM events
                    WHERE action!='seed' AND seq<? ORDER BY seq DESC LIMIT 200""",
                    (int(query.get('before',[2**53])[0]),))
                return [commands.summary(store.event(r)) for r in rows]
        if 'activity' in query:
            with store.transaction() as db:
                rows = db.execute("""SELECT task_id,seq,at,action,reason,desk,thread_id,revision,
                    json_extract(result,'$.status') AS status FROM events
                    WHERE action!='seed' AND julianday(at)>=julianday('now','-1 day')
                    AND seq<? ORDER BY seq DESC LIMIT 200""",(int(query.get('before',[2**53])[0]),))
                return [dict(r) for r in rows]
        if 'id' in query:
            rows = store.history(query['id'][0],limit=1 if query.get('single')==['1'] else 50,
                                 before_seq=int(query['before'][0]) if 'before' in query else None)
            if query.get('compact') == ['1']:
                import commands
                return [commands.summary(row) for row in rows]
            return rows
        from milestones import load
        snapshot = store.snapshot(limit=35)
        snapshot['milestones'], snapshot['milestone_revision'] = load(store.PROJECT, snapshot.get('notes', {}).get('NOTE-PLAN'))
        if query.get('compact') == ['1']:
            snapshot['tasks'] = [research_brief(t) for t in snapshot['tasks']]
        return snapshot

class View(http.BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_POST(self):
        host=f'{HOST}:{PORT}'
        if (self.path!='/edit' or self.headers.get('Host')!=host or
            self.headers.get('Origin')!='http://'+host or
            self.headers.get('Sec-Fetch-Site','same-origin')!='same-origin' or
            self.headers.get('X-Atlas-Edit')!='1' or
            self.headers.get_content_type()!='application/json'):
            return self.send_error(403)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=65536:
                return self.send_error(413)
            data=json.loads(self.rfile.read(size).decode('utf-8'))
            if not isinstance(data,dict) or not isinstance(data.get('project'),str):
                raise ValueError('Project required')
            with lock:
                import projects,editor
                projects.select_project(data.pop('project'))
                result=editor.save(data)
            self.reply(json.dumps(result).encode(),'application/json')
        except ValueError as exc:
            self.reply(json.dumps({'error':str(exc)}).encode(),'application/json',status=409)
        except Exception:
            self.reply(b'{"error":"Save unavailable. Check history before retrying."}','application/json',status=503)

    def do_GET(self):
        if self.headers.get('Host')!=f'{HOST}:{PORT}' or self.headers.get('Sec-Fetch-Site')=='cross-site':
            return self.send_error(403)
        u=urllib.parse.urlsplit(self.path)
        path=u.path
        try:
            if path=='/notifications':
                import notifications
                try:
                    cursors, before = notifications.parse_query(u.query)
                except ValueError:
                    return self.reply(b'{"error":"Invalid notification cursor map"}','application/json',status=400)
                with lock:
                    result = notifications.feed(cursors, before)
                return self.reply(json.dumps(result,separators=(',',':')).encode(),'application/json')
            if path=='/projects':
                import projects
                return self.reply(json.dumps(projects.project_list()).encode(),'application/json')
            if path=='/data':
                args = urllib.parse.parse_qs(u.query)
                project = args.get('project',['demo'])[0]
                state=model(args,project)
                if isinstance(state,dict) and 'seq' in state:
                    state['project']=project
                    tag='"'+project+'-'+str(state['seq'])+'-'+state.get('milestone_revision','')+'"'
                    if args.get('compact') == ['1']:
                        tag = tag[:-1] + '-brief"'
                    if self.headers.get('If-None-Match')==tag:
                        self.send_response(304);self.end_headers();return
                    state['events']=[{k:v for k,v in e.items() if k not in ['before','after']} for e in state['events']]
                else:tag=None
                return self.reply(json.dumps(state,separators=(',',':')).encode(),'application/json',tag)
            if path=='/version':return self.reply((DIST/'ready').read_bytes(),'text/plain')
            if path=='/favicon.ico':return self.reply((ROOT/'desktop'/'Atlas.ico').read_bytes(),'image/x-icon')
            if path=='/':return self.reply((UI/'index.html').read_bytes(),'text/html; charset=utf-8')
            if path.startswith('/pointer-') and path.endswith('.txt'):
                import re
                if not re.fullmatch(r"/pointer-[a-z0-9_-]{1,48}-[0-9a-f]{2,160}\.txt",path):
                    return self.send_error(404)
                ptr = HOME / "pointers" / path[1:]
                if not ptr.is_file() or ptr.resolve()!=ptr:
                    return self.send_error(404)
                return self.reply(ptr.read_bytes(),'text/plain')
            f=(DIST/path[1:]).resolve()
            if not f.is_relative_to(DIST.resolve()) or f.suffix not in {'.js','.css','.woff2','.ttf','.woff','.txt'} or not f.is_file():
                return self.send_error(404)
            return self.reply(f.read_bytes(),{'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'}.get(f.suffix,'text/plain'))
        except Exception:
            import traceback
            traceback.print_exc()
            self.send_error(503)
    def reply(self,body,mime,tag=None,status=200):
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','no-cache' if tag else 'no-store')
        if tag:self.send_header('ETag',tag)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'none'; connect-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(body)

class AtlasServer(http.ThreadingHTTPServer):
    # A second bind on Windows can split requests between incompatible builds.
    allow_reuse_address = sys.platform != 'win32'

if __name__=='__main__':
    with AtlasServer((HOST,PORT),View) as server:
        server.serve_forever()
