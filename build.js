import {readFileSync,writeFileSync} from 'node:fs'
const read = file => readFileSync(new URL(file,import.meta.url),'utf8')
const code = ['core.js','simulate.js','playground.js'].map(read).join('\n')
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')
if (/<\/script/i.test(code)) throw Error('Closing script tag found in source')
const html = read('lab.html').replace('/* style */',()=>read('style.css')).replace('/* code */',()=>code)
writeFileSync(new URL('index.html',import.meta.url),html)
