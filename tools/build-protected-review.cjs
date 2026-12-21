// Local only. Use this output solely on a protected preview target.
require('./build-production.cjs').build(process.argv[2], {preview:true});
