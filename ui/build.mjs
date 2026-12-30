import {build} from 'esbuild'
import {mkdirSync,writeFileSync,renameSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
const out=process.argv.includes('--stage')?'stage':'dist'

await build({conditions:['production'],entryPoints:['main.jsx'],bundle:true,outdir:out,minify:true,format:'esm',splitting:true,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"','import.meta.env.MODE':'"production"','import.meta.env.DEV':'false','import.meta.env.PROD':'true'},loader:{'.woff2':'file','.woff':'file','.ttf':'file','.svg':'dataurl','.png':'dataurl'},logLevel:'warning'})
writeFileSync(out+'/ready.tmp',String(Date.now()))
renameSync(out+'/ready.tmp',out+'/ready')






