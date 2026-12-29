const { minify } = require("terser");
const { createHash } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
(async () => {
  const src = readFileSync(__dirname + '/response.js', 'utf8');
  const sha = createHash('sha256').update(src).digest('hex');
  const result = await minify(src, {
    ecma:5,compress:{passes:2,keep_fargs:true},mangle:{toplevel:false},
    format: { comments:false, preamble: '/*! devchristian1337 (MIT), modified by sugamomutsuki. See YouTube/LICENSE and YouTube/response.js. Source SHA-256: '+sha+' */' }
  });
  writeFileSync(__dirname + '/response.min.js', result.code+'\n');
})();
