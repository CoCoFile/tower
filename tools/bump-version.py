# 배포 전에 실행: index.html 의 css/js 주소 뒤 ?v= 를 새 버전으로 바꾸고 version.txt 갱신
# → 폰 브라우저가 옛 파일을 캐시로 들고 있어도 새 버전을 받게 함
#   python tools/bump-version.py
import re, time, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ver = time.strftime('%Y%m%d%H%M%S')
p = os.path.join(root, 'index.html'); s = open(p, encoding='utf-8').read()
s = re.sub(r'(href="css/[^"?]+|src="js/[^"?]+)(\?v=[^"]*)?"', lambda m: f'{m.group(1)}?v={ver}"', s)
s = re.sub(r"window\.BUILD_VER = '[^']*'", f"window.BUILD_VER = '{ver}'", s)
open(p, 'w', encoding='utf-8').write(s)
open(os.path.join(root, 'version.txt'), 'w').write(ver)
print('version', ver)
