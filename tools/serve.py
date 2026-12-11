# 개발용 정적 서버: 캐시를 막아 고친 파일이 바로 보이게 한다. 사용: python3 tools/serve.py 5183
import sys, http.server
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 5183), H).serve_forever()
