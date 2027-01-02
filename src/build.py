# 在 src 文件夹里运行：python build.py，生成上一层的 index.html
r=lambda f:open(f,encoding='utf-8').read()
h='<!DOCTYPE html>\n<html lang="zh">\n<head>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; frame-src \'self\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>星课堂 · 课堂奖励与成绩一体化工具</title>\n<style>\n'+r('style.css')+'</style>\n</head>\n<body>\n<script>\n'+r('core.js')+r('ui.js')+'</script>\n</body>\n</html>\n'
open('../index.html','w',encoding='utf-8',newline='\n').write(h);print(len(h.encode()))
