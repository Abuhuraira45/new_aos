const assert = require('node:assert/strict');
const vm = require('node:vm');

// Run only trusted local code. Fake storage and DOM prevent actual tag requests.
module.exports = function checkConsent(source) {
  for (const initial of [null, 'no', 'yes']) {
    let choice = initial, click, settings, reloads = 0;
    const requests = [];
    const panel = {
      setAttribute() {},
      addEventListener(_, fn) { click = fn; },
      querySelector() { return {focus() {}}; }
    };
    const context = {
      location: {hostname:'architectsofthesea.com', reload(){reloads++;}},
      localStorage: {getItem(){return choice;}, setItem(_,value){choice=value;}},
      document: {
        createElement: tag => tag === 'section' ? panel : {},
        body: {append(){}},
        head: {append(script){requests.push(script.src);}},
        querySelector: () => ({addEventListener(_,fn){settings=fn;}})
      }
    };
    context.window = context;
    vm.runInNewContext(source,context,{timeout:1000});
    const select = value => click({target:{tagName:'BUTTON',value}});
    assert.equal(requests.length, initial === 'yes' ? 1 : 0);
    if (initial !== 'yes') {
      select('no');
      assert.equal(requests.length,0);
      assert(!context.aosAnalyticsAllowed);
      settings();
      select('yes');
    }
    assert.deepEqual(requests,['https://www.googletagmanager.com/gtm.js?id=GTM-PWZ24SPC']);
    assert(context.aosAnalyticsAllowed);
    settings();
    select('no');
    assert.equal(choice,'no');
    assert(!context.aosAnalyticsAllowed);
    assert.equal(reloads,1);
  }
};
