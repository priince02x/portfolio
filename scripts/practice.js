// A self-contained example of the topic → practice → revision flow.
// No account, network requests or saved answers.
(() => {
  'use strict';
  const examples = {
    current: {
      question: 'A 6 V battery is connected across a 3 Ω resistor. What current flows?',
      choices: [
        ['2 A', true, 'Correct. Ohm’s law gives I = V / R, so 6 V / 3 Ω = 2 A. Next, try changing the resistance.'],
        ['18 A', false, 'Revisit rearranging equations. Starting from V = IR, divide both sides by R. Try again.'],
        ['0.5 A', false, 'Revisit units. A volt divided by an ohm gives an ampere. Which value belongs on top?']
      ]
    },
    slope: {
      question: 'A line passes through (1, 2) and (3, 8). What is its slope?',
      choices: [
        ['6', false, 'Revisit rates of change. The rise is 6. Divide that by the change in x and try again.'],
        ['1/3', false, 'Revisit rise over run. The change in y belongs in the numerator. Try again.'],
        ['3', true, 'Correct. The line rises 6 units over a run of 2, so the slope is 3. Next, try a line that slopes down.']
      ]
    }
  };
  const topic = document.querySelector('#topic');
  const question = document.querySelector('#question');
  const answers = document.querySelector('#answers');
  const review = document.querySelector('#review');
  let current, selected;
  function choose(button, index) {
    if (button === selected) return;
    selected?.setAttribute('aria-pressed', 'false');
    selected = button;
    const [, correct, feedback] = current.choices[index];
    button.setAttribute('aria-pressed', 'true');
    button.dataset.result = correct ? 'correct' : 'retry';
    review.textContent = feedback;
  }
  function showQuestion() {
    current = examples[topic.value];
    selected = null;
    question.textContent = current.question;
    review.textContent = 'Choose an answer to see what to revise.';
    // Keep a stable set of controls. Each listener reads the current topic.
    current.choices.forEach(([label], index) => {
      let button = answers.children[index];
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.addEventListener('click', () => choose(button, index));
        answers.append(button);
      }
      delete button.dataset.result;
      button.textContent = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', 'false');
    });
    while (answers.children.length > current.choices.length) answers.lastElementChild.remove();
  }
  topic.addEventListener('change', showQuestion);
  showQuestion();
  document.querySelector('#practice').hidden = false;
  document.querySelector('[data-try]').hidden = false;
})();
