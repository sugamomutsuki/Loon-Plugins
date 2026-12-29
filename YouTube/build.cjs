const { minify } = require("terser");
const { createHash } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require('node:path');
(async () => {
  for (const name of ['request','response']) {
    const src = readFileSync(join(__dirname, name+'.js'), 'utf8');
    const sha = createHash('sha256').update(src).digest('hex');
    const result = await minify(src, {
      ecma:5, compress:{passes:2,keep_fargs:true}, mangle:{toplevel:false},
      format: { comments:false, preamble: '/*! devchristian1337 (MIT), modified by sugamomutsuki. See YouTube/LICENSE and YouTube/'+name+'.js. Source SHA-256: '+sha+' */' }
    });
    writeFileSync(join(__dirname, name+'.min.js'), result.code+'\n');
  }
})();
