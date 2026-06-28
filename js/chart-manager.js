/**
 * ChartManager Module
 * Renders all dashboard charts using Chart.js and D3.js.
 * Depends on: Chart (Chart.js 4.x), d3 (D3.js v7) globally available
 */
window.ChartManager = (function () {
  'use strict';

  var COLORS = ['#00d4ff', '#7c4dff', '#ff4081', '#00e676', '#ff9100', '#ffea00', '#448aff', '#e040fb', '#76ff03', '#ff6e40', '#40c4ff'];

  var chartInstances = [];
  var resizeObservers = [];
  var currentData = null;

  // ── Helpers ────────────────────────────────────────────────────────────

  function hexToRgba(hex, alpha) {
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  function getColor(index) {
    return COLORS[index % COLORS.length];
  }

  function getTextColor() {
    var theme = document.documentElement.getAttribute('data-theme');
    return theme === 'light' ? '#333333' : '#b0b8c8';
  }

  function getGridColor() {
    var theme = document.documentElement.getAttribute('data-theme');
    return theme === 'light' ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
  }

  // ── Chart 1: Bar Chart (Skills by Category) ──────────────────────────

  function renderBarChart(data) {
    var canvas = document.getElementById('chart-bar');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');

    var labels = data.categories.map(function (c) { return c.name; });
    var values = data.categories.map(function (c) { return c.count; });

    // Create gradient fills
    var bgColors = data.categories.map(function (c, i) {
      var gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
      gradient.addColorStop(0, hexToRgba(getColor(i), 0.8));
      gradient.addColorStop(1, hexToRgba(getColor(i), 0.3));
      return gradient;
    });

    var borderColors = data.categories.map(function (c, i) {
      return getColor(i);
    });

    var chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Number of Skills',
          data: values,
          backgroundColor: bgColors,
          borderColor: borderColors,
          borderWidth: 1,
          borderRadius: 6,
          barPercentage: 0.7
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          delay: function (context) {
            return context.dataIndex * 100;
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(15, 20, 35, 0.9)',
            titleColor: '#00d4ff',
            bodyColor: '#e0e6ed',
            borderColor: 'rgba(0, 212, 255, 0.3)',
            borderWidth: 1,
            cornerRadius: 8,
            padding: 12,
            callbacks: {
              title: function (items) { return items[0].label; },
              label: function (item) { return item.parsed.x + ' skills'; }
            }
          }
        },
        scales: {
          x: {
            grid: { color: getGridColor() },
            ticks: { color: getTextColor(), font: { size: 12 } },
            beginAtZero: true
          },
          y: {
            grid: { display: false },
            ticks: {
              color: getTextColor(),
              font: { size: 11 },
              callback: function (value) {
                var label = this.getLabelForValue(value);
                return label.length > 25 ? label.substring(0, 22) + '...' : label;
              }
            }
          }
        }
      }
    });

    chartInstances.push(chart);
  }

  // ── Chart 2: Doughnut Chart (Technical vs Business) ──────────────────

  function renderDoughnutChart(data) {
    var canvas = document.getElementById('chart-pie');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');

    var techCount = data.metrics.technicalCount;
    var bizCount = data.metrics.businessCount;
    var total = techCount + bizCount;
    var largerPct = total > 0 ? Math.round((Math.max(techCount, bizCount) / total) * 100) : 0;

    // Center text plugin
    var centerTextPlugin = {
      id: 'centerText',
      afterDraw: function (chart) {
        var width = chart.width;
        var height = chart.height;
        var ctx2 = chart.ctx;
        ctx2.save();

        var fontSize = Math.min(width, height) * 0.12;
        ctx2.font = 'bold ' + fontSize + 'px Inter, sans-serif';
        ctx2.fillStyle = getTextColor();
        ctx2.textAlign = 'center';
        ctx2.textBaseline = 'middle';
        ctx2.fillText(largerPct + '%', width / 2, height / 2 - fontSize * 0.3);

        var subSize = fontSize * 0.5;
        ctx2.font = subSize + 'px Inter, sans-serif';
        ctx2.fillStyle = hexToRgba(getTextColor(), 0.6);
        var largerLabel = techCount >= bizCount ? 'Technical' : 'Business';
        ctx2.fillText(largerLabel, width / 2, height / 2 + fontSize * 0.5);

        ctx2.restore();
      }
    };

    var chart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Technical', 'Business'],
        datasets: [{
          data: [techCount, bizCount],
          backgroundColor: ['#00d4ff', '#7c4dff'],
          borderColor: ['rgba(0, 212, 255, 0.3)', 'rgba(124, 77, 255, 0.3)'],
          borderWidth: 2,
          hoverOffset: 10
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: getTextColor(),
              font: { size: 13, family: 'Inter, sans-serif' },
              padding: 20,
              usePointStyle: true,
              pointStyleWidth: 12
            }
          },
          tooltip: {
            backgroundColor: 'rgba(15, 20, 35, 0.9)',
            titleColor: '#00d4ff',
            bodyColor: '#e0e6ed',
            borderColor: 'rgba(0, 212, 255, 0.3)',
            borderWidth: 1,
            cornerRadius: 8,
            padding: 12,
            callbacks: {
              label: function (item) {
                var pct = total > 0 ? Math.round((item.parsed / total) * 100) : 0;
                return item.label + ': ' + item.parsed + ' skills (' + pct + '%)';
              }
            }
          }
        }
      },
      plugins: [centerTextPlugin]
    });

    chartInstances.push(chart);
  }

  // ── Chart 3: Treemap (D3.js) ─────────────────────────────────────────

  function renderTreemap(data) {
    var container = document.getElementById('chart-treemap');
    if (!container) return;
    container.innerHTML = '';

    var width = container.clientWidth || 500;
    var height = container.clientHeight || 400;
    if (height < 200) height = 400;

    // Build hierarchy data
    var hierarchyData = {
      name: 'Skills',
      children: data.categories.map(function (cat, ci) {
        return {
          name: cat.name,
          colorIndex: ci,
          children: cat.skills.map(function (skill) {
            // Find frequency
            var freq = 1;
            for (var s = 0; s < data.skills.length; s++) {
              if (data.skills[s].name === skill) {
                freq = data.skills[s].frequency;
                break;
              }
            }
            return { name: skill, value: freq, colorIndex: ci };
          })
        };
      })
    };

    var svg = d3.select(container)
      .append('svg')
      .attr('width', width)
      .attr('height', height);

    // Tooltip
    var tooltip = d3.select(container)
      .append('div')
      .style('position', 'absolute')
      .style('background', 'rgba(15, 20, 35, 0.95)')
      .style('color', '#e0e6ed')
      .style('padding', '8px 12px')
      .style('border-radius', '8px')
      .style('font-size', '12px')
      .style('pointer-events', 'none')
      .style('opacity', 0)
      .style('border', '1px solid rgba(0, 212, 255, 0.3)')
      .style('z-index', '100')
      .style('white-space', 'nowrap');

    var root = d3.hierarchy(hierarchyData)
      .sum(function (d) { return d.value || 0; })
      .sort(function (a, b) { return b.value - a.value; });

    d3.treemap()
      .size([width, height])
      .padding(2)
      .round(true)(root);

    var leaves = root.leaves();

    var cells = svg.selectAll('g')
      .data(leaves)
      .enter()
      .append('g')
      .attr('transform', function (d) { return 'translate(' + d.x0 + ',' + d.y0 + ')'; });

    cells.append('rect')
      .attr('width', function (d) { return Math.max(0, d.x1 - d.x0); })
      .attr('height', function (d) { return Math.max(0, d.y1 - d.y0); })
      .attr('fill', function (d) { return hexToRgba(getColor(d.data.colorIndex), 0.7); })
      .attr('stroke', 'rgba(0,0,0,0.2)')
      .attr('stroke-width', 0.5)
      .attr('rx', 3)
      .style('cursor', 'pointer')
      .on('mouseover', function (event, d) {
        d3.select(this).attr('fill', getColor(d.data.colorIndex));
        tooltip.style('opacity', 1)
          .html('<strong>' + d.data.name + '</strong><br/>Count: ' + d.data.value);
      })
      .on('mousemove', function (event) {
        var rect = container.getBoundingClientRect();
        tooltip
          .style('left', (event.clientX - rect.left + 12) + 'px')
          .style('top', (event.clientY - rect.top - 10) + 'px');
      })
      .on('mouseout', function (event, d) {
        d3.select(this).attr('fill', hexToRgba(getColor(d.data.colorIndex), 0.7));
        tooltip.style('opacity', 0);
      });

    // Labels
    cells.append('text')
      .attr('x', 4)
      .attr('y', 14)
      .text(function (d) {
        var w = d.x1 - d.x0;
        var h = d.y1 - d.y0;
        if (w < 50 || h < 20) return '';
        var maxChars = Math.floor(w / 7);
        return d.data.name.length > maxChars ? d.data.name.substring(0, maxChars - 1) + '…' : d.data.name;
      })
      .attr('fill', '#fff')
      .attr('font-size', '11px')
      .attr('font-family', 'Inter, sans-serif')
      .style('pointer-events', 'none');

    // Responsive
    var ro = new ResizeObserver(function () {
      var newW = container.clientWidth;
      var newH = container.clientHeight || 400;
      if (newH < 200) newH = 400;
      if (Math.abs(newW - width) > 20 || Math.abs(newH - height) > 20) {
        container.innerHTML = '';
        renderTreemap(currentData);
      }
    });
    ro.observe(container);
    resizeObservers.push(ro);
  }

  // ── Chart 4: Heatmap (D3.js) ─────────────────────────────────────────

  function renderHeatmap(data) {
    var container = document.getElementById('chart-heatmap');
    if (!container) return;
    container.innerHTML = '';
    container.style.position = 'relative';

    var margin = { top: 20, right: 60, bottom: 100, left: 160 };
    var fullWidth = container.clientWidth || 600;
    var width = fullWidth - margin.left - margin.right;

    // Prepare data: rows = categories, cols = top 15 skills
    var topSkills = data.skills
      .slice()
      .sort(function (a, b) { return b.frequency - a.frequency; })
      .slice(0, 15);

    var skillNames = topSkills.map(function (s) { return s.name; });
    var catNames = data.categories.map(function (c) { return c.name; });

    // Build matrix: does this category contain this skill?
    var matrix = [];
    var maxVal = 0;
    for (var ci = 0; ci < catNames.length; ci++) {
      for (var si = 0; si < skillNames.length; si++) {
        var cat = data.categories[ci];
        var hasSkill = cat.skills.indexOf(skillNames[si]) !== -1;
        // Find frequency
        var freq = 0;
        if (hasSkill) {
          for (var f = 0; f < data.skills.length; f++) {
            if (data.skills[f].name === skillNames[si]) {
              freq = data.skills[f].frequency;
              break;
            }
          }
        }
        matrix.push({ category: catNames[ci], skill: skillNames[si], value: freq });
        if (freq > maxVal) maxVal = freq;
      }
    }

    if (maxVal === 0) maxVal = 1;

    var cellW = Math.max(30, Math.floor(width / skillNames.length));
    var cellH = Math.max(24, Math.min(36, 300 / catNames.length));
    var height = cellH * catNames.length;

    var svg = d3.select(container)
      .append('svg')
      .attr('width', fullWidth)
      .attr('height', height + margin.top + margin.bottom)
      .append('g')
      .attr('transform', 'translate(' + margin.left + ',' + margin.top + ')');

    // Color scale: custom cyan-to-purple
    var colorScale = d3.scaleSequential()
      .domain([0, maxVal])
      .interpolator(function (t) {
        // From dark (no data) to cyan to purple
        if (t === 0) return 'rgba(255,255,255,0.03)';
        var r = Math.round(0 + t * 124);
        var g = Math.round(212 - t * 135);
        var b = Math.round(255);
        return 'rgb(' + r + ',' + g + ',' + b + ')';
      });

    // Tooltip
    var tooltip = d3.select(container)
      .append('div')
      .style('position', 'absolute')
      .style('background', 'rgba(15, 20, 35, 0.95)')
      .style('color', '#e0e6ed')
      .style('padding', '8px 12px')
      .style('border-radius', '8px')
      .style('font-size', '12px')
      .style('pointer-events', 'none')
      .style('opacity', 0)
      .style('border', '1px solid rgba(0, 212, 255, 0.3)')
      .style('z-index', '100')
      .style('white-space', 'nowrap');

    // X axis (skills)
    var xScale = d3.scaleBand().domain(skillNames).range([0, cellW * skillNames.length]).padding(0.05);
    var yScale = d3.scaleBand().domain(catNames).range([0, height]).padding(0.05);

    svg.append('g')
      .attr('transform', 'translate(0,' + height + ')')
      .call(d3.axisBottom(xScale).tickSize(0))
      .selectAll('text')
      .attr('transform', 'rotate(-45)')
      .style('text-anchor', 'end')
      .attr('dx', '-0.5em')
      .attr('dy', '0.15em')
      .style('fill', getTextColor())
      .style('font-size', '10px')
      .style('font-family', 'Inter, sans-serif');

    // Y axis (categories)
    svg.append('g')
      .call(d3.axisLeft(yScale).tickSize(0))
      .selectAll('text')
      .style('fill', getTextColor())
      .style('font-size', '10px')
      .style('font-family', 'Inter, sans-serif')
      .each(function () {
        var text = d3.select(this).text();
        if (text.length > 22) {
          d3.select(this).text(text.substring(0, 19) + '...');
        }
      });

    // Remove axis lines
    svg.selectAll('.domain').attr('stroke', 'none');

    // Cells
    svg.selectAll('.heatmap-cell')
      .data(matrix)
      .enter()
      .append('rect')
      .attr('class', 'heatmap-cell')
      .attr('x', function (d) { return xScale(d.skill); })
      .attr('y', function (d) { return yScale(d.category); })
      .attr('width', xScale.bandwidth())
      .attr('height', yScale.bandwidth())
      .attr('fill', function (d) { return colorScale(d.value); })
      .attr('rx', 3)
      .style('cursor', 'pointer')
      .on('mouseover', function (event, d) {
        d3.select(this).attr('stroke', '#00d4ff').attr('stroke-width', 2);
        tooltip.style('opacity', 1)
          .html('<strong>' + d.category + '</strong><br/>' + d.skill + ': ' + d.value);
      })
      .on('mousemove', function (event) {
        var rect = container.getBoundingClientRect();
        tooltip
          .style('left', (event.clientX - rect.left + 12) + 'px')
          .style('top', (event.clientY - rect.top - 10) + 'px');
      })
      .on('mouseout', function () {
        d3.select(this).attr('stroke', 'none');
        tooltip.style('opacity', 0);
      });

    // Legend
    var legendWidth = 120;
    var legendHeight = 12;
    var legendSvg = svg.append('g')
      .attr('transform', 'translate(' + (cellW * skillNames.length - legendWidth - 10) + ',' + (-15) + ')');

    var defs = legendSvg.append('defs');
    var linearGradient = defs.append('linearGradient').attr('id', 'heatmap-legend-gradient');
    linearGradient.append('stop').attr('offset', '0%').attr('stop-color', colorScale(0));
    linearGradient.append('stop').attr('offset', '100%').attr('stop-color', colorScale(maxVal));

    legendSvg.append('rect')
      .attr('width', legendWidth)
      .attr('height', legendHeight)
      .attr('fill', 'url(#heatmap-legend-gradient)')
      .attr('rx', 3);

    legendSvg.append('text')
      .attr('x', 0).attr('y', -3)
      .text('0')
      .style('fill', getTextColor())
      .style('font-size', '9px');

    legendSvg.append('text')
      .attr('x', legendWidth).attr('y', -3)
      .attr('text-anchor', 'end')
      .text(maxVal)
      .style('fill', getTextColor())
      .style('font-size', '9px');

    // Responsive
    var ro = new ResizeObserver(function () {
      var newW = container.clientWidth;
      if (Math.abs(newW - fullWidth) > 30) {
        container.innerHTML = '';
        renderHeatmap(currentData);
      }
    });
    ro.observe(container);
    resizeObservers.push(ro);
  }

  // ── Chart 5: Radar Chart (Conditional) ────────────────────────────────

  function renderRadarChart(data) {
    var cardEl = document.getElementById('chart-radar-card');
    var canvas = document.getElementById('chart-radar');
    if (!canvas) return;

    if (!data.hasDepartmentData && !data.hasEmployeeData) {
      if (cardEl) cardEl.style.display = 'none';
      return;
    }
    if (cardEl) cardEl.style.display = '';

    var ctx = canvas.getContext('2d');
    var labels = data.categories.map(function (c) { return c.name; });
    var datasets = [];

    if (data.departments && data.departments.length > 0) {
      // Compare top 4 departments by skill count
      var sortedDepts = data.departments.slice().sort(function (a, b) { return b.skillCount - a.skillCount; });
      var topDepts = sortedDepts.slice(0, 4);

      for (var di = 0; di < topDepts.length; di++) {
        var dept = topDepts[di];
        var deptData = labels.map(function (catName) {
          var cat = null;
          for (var ci = 0; ci < data.categories.length; ci++) {
            if (data.categories[ci].name === catName) {
              cat = data.categories[ci];
              break;
            }
          }
          if (!cat) return 0;
          // Count how many of this category's skills the department has
          var count = 0;
          for (var si = 0; si < cat.skills.length; si++) {
            if (dept.skills.indexOf(cat.skills[si]) !== -1) count++;
          }
          return count;
        });

        datasets.push({
          label: dept.name,
          data: deptData,
          backgroundColor: hexToRgba(getColor(di), 0.15),
          borderColor: getColor(di),
          borderWidth: 2,
          pointBackgroundColor: getColor(di),
          pointBorderColor: '#fff',
          pointBorderWidth: 1,
          pointRadius: 4,
          pointHoverRadius: 6
        });
      }
    } else if (data.employees && data.employees.length > 0) {
      // Compare top 5 employees by total skill count
      var sortedEmps = data.employees.slice().sort(function (a, b) { return b.skills.length - a.skills.length; });
      var topEmps = sortedEmps.slice(0, 5);

      for (var ei = 0; ei < topEmps.length; ei++) {
        var emp = topEmps[ei];
        var empData = labels.map(function (catName) {
          var cat = null;
          for (var ci = 0; ci < data.categories.length; ci++) {
            if (data.categories[ci].name === catName) {
              cat = data.categories[ci];
              break;
            }
          }
          if (!cat) return 0;
          var count = 0;
          for (var si = 0; si < cat.skills.length; si++) {
            if (emp.skills.indexOf(cat.skills[si]) !== -1) count++;
          }
          return count;
        });

        datasets.push({
          label: emp.name,
          data: empData,
          backgroundColor: hexToRgba(getColor(ei), 0.12),
          borderColor: getColor(ei),
          borderWidth: 2,
          pointBackgroundColor: getColor(ei),
          pointBorderColor: '#fff',
          pointBorderWidth: 1,
          pointRadius: 3,
          pointHoverRadius: 5
        });
      }
    }

    // Truncate long labels for radar axes
    var shortLabels = labels.map(function (l) {
      return l.length > 18 ? l.substring(0, 15) + '…' : l;
    });

    var chart = new Chart(ctx, {
      type: 'radar',
      data: {
        labels: shortLabels,
        datasets: datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: getTextColor(),
              font: { size: 11, family: 'Inter, sans-serif' },
              padding: 15,
              usePointStyle: true,
              pointStyleWidth: 10
            }
          },
          tooltip: {
            backgroundColor: 'rgba(15, 20, 35, 0.9)',
            titleColor: '#00d4ff',
            bodyColor: '#e0e6ed',
            borderColor: 'rgba(0, 212, 255, 0.3)',
            borderWidth: 1,
            cornerRadius: 8,
            padding: 12
          }
        },
        scales: {
          r: {
            suggestedMin: 0,
            grid: { color: getGridColor() },
            angleLines: { color: getGridColor() },
            pointLabels: {
              color: getTextColor(),
              font: { size: 10, family: 'Inter, sans-serif' }
            },
            ticks: {
              color: getTextColor(),
              backdropColor: 'transparent',
              font: { size: 9 },
              stepSize: 1
            }
          }
        }
      }
    });

    chartInstances.push(chart);
  }

  // ── Public API ────────────────────────────────────────────────────────

  function renderAll(data) {
    if (!data) return;
    currentData = data;

    try { renderBarChart(data); } catch (e) { console.error('Bar chart error:', e); }
    try { renderDoughnutChart(data); } catch (e) { console.error('Doughnut chart error:', e); }
    try { renderTreemap(data); } catch (e) { console.error('Treemap error:', e); }
    try { renderHeatmap(data); } catch (e) { console.error('Heatmap error:', e); }
    try { renderRadarChart(data); } catch (e) { console.error('Radar chart error:', e); }
  }

  function destroy() {
    for (var i = 0; i < chartInstances.length; i++) {
      try { chartInstances[i].destroy(); } catch (e) { /* ignore */ }
    }
    chartInstances = [];

    for (var j = 0; j < resizeObservers.length; j++) {
      try { resizeObservers[j].disconnect(); } catch (e) { /* ignore */ }
    }
    resizeObservers = [];

    // Clear D3 containers
    var treemapEl = document.getElementById('chart-treemap');
    if (treemapEl) treemapEl.innerHTML = '';
    var heatmapEl = document.getElementById('chart-heatmap');
    if (heatmapEl) heatmapEl.innerHTML = '';

    currentData = null;
  }

  return {
    renderAll: renderAll,
    destroy: destroy
  };
})();
