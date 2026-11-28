(() => {
  'use strict';

  window.InvestmentsCaseLayout = {
    create({ onStart }) {
      const completed = new Set();
      const flow = window.InvestmentsCaseFlow.create(completed);
      const stepbar = document.querySelector('.case-stepbar');
      const steps = [...stepbar.querySelectorAll('a[href^="#phase"]')];
      const extensions = stepbar.querySelector('.case-extensions');
      const links = [...stepbar.querySelectorAll('a[href^="#"]')];
      const panels = links.map(link => document.getElementById(link.hash.slice(1)));
      const startButton = document.getElementById('startCase');
      const caseActions = document.getElementById('caseActions');
      const bar = document.getElementById('bar');
      const status = document.getElementById('progress');
      let started = false;
      let ready = false;
      let startRequested = false;
      let selectedPanel = 0;

      function updateStepbarHeight() {
        document.documentElement.style.setProperty('--case-stepbar-height', stepbar.offsetHeight + 'px');
      }
      if ('ResizeObserver' in window) new ResizeObserver(updateStepbarHeight).observe(stepbar);

      function resumePanel() {
        return Math.min(completed.size + 1, steps.length);
      }

      function sync() {
        flow.sync();
        const count = completed.size;
        const allRequiredDone = count === steps.length;
        const lastAvailable = started ? (allRequiredDone ? panels.length - 1 : count + 1) : 0;
        selectedPanel = Math.min(selectedPanel, lastAvailable);
        if (extensions) extensions.hidden = !started || !allRequiredDone;
        caseActions.hidden = !started;
        if (!startRequested || ready) startButton.textContent = started ? 'Continue case' : 'Start case';

        panels.forEach((panel, index) => {
          panel.hidden = index !== selectedPanel;
          panel.toggleAttribute('data-case-available', index <= lastAvailable);
        });
        bar.value = count;
        const progressText = count + ' of ' + steps.length + ' checkpoints completed';
        if (status.textContent !== progressText) status.textContent = progressText;
        steps.forEach((step, index) => {
          if (!started) {
            step.setAttribute('aria-disabled', 'true');
            step.tabIndex = -1;
            step.title = 'Start the case from The Brief.';
          }
          const passed = completed.has(index + 1);
          step.toggleAttribute('data-complete', passed);
          step.querySelector('.case-step-icon').textContent = passed ? '✓' : String(index + 1);
          if (passed) step.setAttribute('aria-label', step.querySelector('.case-step-label').textContent + ', completed');
          else step.removeAttribute('aria-label');
        });
        links.forEach((link, index) => {
          if (index === selectedPanel) link.setAttribute('aria-current', 'step');
          else link.removeAttribute('aria-current');
        });
      }

      function focusPanel() {
        const panel = panels[selectedPanel];
        const heading = panel.querySelector('h2');
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
        updateStepbarHeight();
        panel.scrollIntoView({ block: 'start' });
      }

      function start() {
        started = true;
        selectedPanel = resumePanel();
        sync();
        onStart();
        focusPanel();
      }

      startButton.addEventListener('click', () => {
        if (ready) {
          start();
          return;
        }
        startRequested = true;
        startButton.disabled = true;
        startButton.textContent = 'Starting…';
      });
      links.forEach((link, index) => {
        link.addEventListener('click', event => {
          event.preventDefault();
          if (!panels[index].hasAttribute('data-case-available')) return;
          selectedPanel = index;
          sync();
          focusPanel();
        });
      });

      updateStepbarHeight();
      sync();
      return {
        completed,
        get started() { return started; },
        sync,
        canCheck(phase, report = true) {
          return (started || !report) && flow.canCheck(phase);
        },
        finishCheck(phase, passed, report = true) {
          const required = phase <= steps.length;
          const advance = report && passed && phase < steps.length && !completed.has(phase);
          if (required) {
            if (passed) completed.add(phase);
            else completed.delete(phase);
          }
          if (advance) selectedPanel = phase + 1;
          sync();
          if (advance) focusPanel();
        },
        restore(check, { started: storedStarted, hasSavedWork } = {}) {
          started = storedStarted === true || (storedStarted === undefined && hasSavedWork === true);
          if (started) {
            flow.restore(check);
            selectedPanel = resumePanel();
          }
          ready = true;
          startButton.disabled = false;
          sync();
          if (startRequested) start();
        },
        reset() {
          completed.clear();
          started = false;
          selectedPanel = 0;
          sync();
          focusPanel();
        }
      };
    }
  };
})();
