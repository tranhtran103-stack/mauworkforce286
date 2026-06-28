/**
 * KPIManager Module
 * Renders KPI metric cards with animated counters.
 */
window.KPIManager = (function () {
  'use strict';

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function animateCounter(element, target, duration) {
    if (typeof target !== 'number' || isNaN(target)) {
      element.textContent = target;
      return;
    }

    var start = 0;
    var startTime = null;
    var isFloat = target % 1 !== 0;

    function step(timestamp) {
      if (!startTime) startTime = timestamp;
      var elapsed = timestamp - startTime;
      var progress = Math.min(elapsed / duration, 1);
      var easedProgress = easeOutCubic(progress);
      var current = Math.round(start + (target - start) * easedProgress);

      if (isFloat) {
        current = (start + (target - start) * easedProgress).toFixed(1);
      }

      element.textContent = current;

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        element.textContent = target;
      }
    }

    requestAnimationFrame(step);
  }

  function render(data, container) {
    if (!data || !data.metrics) return;
    if (!container) container = document.getElementById('kpi-grid');
    if (!container) return;

    var kpis = [
      { icon: '📊', label: 'Total Categories', value: data.metrics.totalCategories, color: '--accent-cyan' },
      { icon: '🎯', label: 'Total Skills', value: data.metrics.totalSkills, color: '--accent-purple' },
      { icon: '⚙️', label: 'Technical Skills', value: data.metrics.technicalCount, color: '--accent-pink' },
      { icon: '💼', label: 'Business Skills', value: data.metrics.businessCount, color: '--accent-green' },
      { icon: '🔥', label: 'Most Frequent', value: data.metrics.mostFrequent.name, subvalue: data.metrics.mostFrequent.count + ' occurrences', color: '--accent-orange' },
      { icon: '📈', label: 'Distribution Score', value: data.metrics.distributionScore + '%', displayValue: data.metrics.distributionScore, isPercentage: true, color: '--accent-yellow' }
    ];

    container.innerHTML = '';

    for (var i = 0; i < kpis.length; i++) {
      var kpi = kpis[i];
      var card = document.createElement('div');
      card.className = 'kpi-card animate-slide-up';
      card.style.setProperty('--delay', (i * 0.1) + 's');
      card.style.animationDelay = 'var(--delay)';

      var iconDiv = document.createElement('div');
      iconDiv.className = 'kpi-icon';
      iconDiv.style.background = 'var(' + kpi.color + ')';
      iconDiv.textContent = kpi.icon;

      var valueDiv = document.createElement('div');
      valueDiv.className = 'kpi-value';

      var labelDiv = document.createElement('div');
      labelDiv.className = 'kpi-label';
      labelDiv.textContent = kpi.label;

      card.appendChild(iconDiv);
      card.appendChild(valueDiv);
      card.appendChild(labelDiv);

      if (kpi.subvalue) {
        var subDiv = document.createElement('div');
        subDiv.className = 'kpi-subvalue';
        subDiv.textContent = kpi.subvalue;
        card.appendChild(subDiv);
      }

      container.appendChild(card);

      // Animate numeric values
      if (typeof kpi.value === 'number') {
        animateCounter(valueDiv, kpi.value, 1500);
      } else if (kpi.isPercentage && typeof kpi.displayValue === 'number') {
        // Animate the number then append %
        (function (el, target) {
          var startTime = null;
          function step(timestamp) {
            if (!startTime) startTime = timestamp;
            var elapsed = timestamp - startTime;
            var progress = Math.min(elapsed / 1500, 1);
            var easedProgress = easeOutCubic(progress);
            var current = Math.round(target * easedProgress);
            el.textContent = current + '%';
            if (progress < 1) {
              requestAnimationFrame(step);
            } else {
              el.textContent = target + '%';
            }
          }
          requestAnimationFrame(step);
        })(valueDiv, kpi.displayValue);
      } else {
        valueDiv.textContent = kpi.value;
      }
    }
  }

  return {
    render: render
  };
})();
