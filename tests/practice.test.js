const test = require('node:test');
const assert = require('node:assert/strict');
const {runInNewContext} = require('node:vm');
const {readFileSync} = require('node:fs');
const source = readFileSync('scripts/practice.js', 'utf8');

function example(){
  const element = () => ({
    hidden:true, children:[], dataset:{},
    append(child){this.children.push(child);},
    replaceChildren(){this.children=[];},
    setAttribute(key,value){this[key]=value;},
    addEventListener(name,listener){this[name]=listener;}
  });
  const fields = Object.fromEntries(['#topic','#question','#answers','#review','#practice','[data-try]']
    .map(selector=>[selector,element()]));
  fields['#topic'].value='current';
  runInNewContext(source,{document:{querySelector:key=>fields[key],createElement:element}});
  assert.equal(fields['#practice'].hidden,false);
  assert.equal(fields['[data-try]'].hidden,false);
  return {topic:fields['#topic'],answers:fields['#answers'],review:fields['#review'],question:fields['#question']};
}

test('an incorrect answer points to a prerequisite and can be retried',()=>{
  const {answers,review}=example();
  const [right,wrong,inverted]=answers.children;
  wrong.click();
  assert.match(review.textContent,/rearranging/);
  inverted.click();
  assert.match(review.textContent,/units/);
  right.click();
  assert.match(review.textContent,/Correct.*2 A/);
  assert.deepEqual(answers.children.map(b=>b['aria-pressed']),['true','false','false']);
});

test('switching topics clears the previous choice and gives topic-specific feedback',()=>{
  const {topic,answers,question,review}=example();
  answers.children[0].click();
  topic.value='slope';
  topic.change();
  assert.match(question.textContent,/slope/);
  assert.match(review.textContent,/Choose an answer/);
  assert.equal(answers.children.length,3);
  assert.ok(answers.children.every(b=>b['aria-pressed']==='false'));
  answers.children[0].click();
  assert.match(review.textContent,/rates of change/);
  answers.children[2].click();
  assert.match(review.textContent,/Correct.*slope is 3/);
});
