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

test('100 topic switches reuse the same buttons with unique labels and current feedback',()=>{
  const {topic,answers,review}=example();
  const buttons=Array.from(answers.children);
  for(let i=0;i<100;i++){
    topic.value=i%2?'current':'slope';
    topic.change();
    assert.equal(new Set(answers.children.map(b=>b.textContent)).size,3);
    buttons.forEach((button,j)=>{
      assert.equal(button,answers.children[j]);
      assert.equal(button['aria-pressed'],'false');
      assert.equal(button.dataset.result,undefined);
    });
    const answer=buttons[i%2?0:2];
    answer.click();
    answer.click();
    assert.match(review.textContent,i%2?/Correct.*2 A/:/Correct.*slope/);
    assert.equal(answers.children.filter(b=>b['aria-pressed']==='true').length,1);
  }
});
