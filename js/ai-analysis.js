/**
 * AIAnalysis Module
 * Handles API key management, AI report generation via Gemini, and Markdown rendering.
 * Depends on: marked (Marked.js) globally available
 */
window.AIAnalysis = (function () {
  'use strict';

  var STORAGE_KEY = 'gemini_api_key';

  // ── API Key Management ────────────────────────────────────────────────

  function requestAPIKey() {
    // Check session storage first
    var stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) return Promise.resolve(stored);

    return new Promise(function (resolve) {
      var modal = document.getElementById('api-key-modal');
      var input = document.getElementById('api-key-input');
      var submitBtn = document.getElementById('api-key-submit');
      var cancelBtn = document.getElementById('api-key-cancel');

      if (!modal || !input || !submitBtn || !cancelBtn) {
        resolve(null);
        return;
      }

      modal.classList.remove('hidden');
      input.value = '';
      input.focus();

      function cleanup() {
        modal.classList.add('hidden');
        submitBtn.removeEventListener('click', onSubmit);
        cancelBtn.removeEventListener('click', onCancel);
        input.removeEventListener('keydown', onKeydown);
      }

      function onSubmit() {
        var key = input.value.trim();
        if (key.length < 10) {
          if (typeof window.showToast === 'function') {
            window.showToast('Invalid API key. Please enter a valid Gemini API key.', 'error');
          }
          return;
        }
        sessionStorage.setItem(STORAGE_KEY, key);
        cleanup();
        resolve(key);
      }

      function onCancel() {
        cleanup();
        resolve(null);
      }

      function onKeydown(e) {
        if (e.key === 'Enter') onSubmit();
        if (e.key === 'Escape') onCancel();
      }

      submitBtn.addEventListener('click', onSubmit);
      cancelBtn.addEventListener('click', onCancel);
      input.addEventListener('keydown', onKeydown);
    });
  }

  // ── Prompt Building ───────────────────────────────────────────────────

  function buildPrompt(data) {
    var lines = [];
    lines.push('You are an expert workforce intelligence analyst. Analyze the following organizational skill data and provide a comprehensive, actionable intelligence report.\n');

    // Summary
    lines.push('## Data Summary');
    lines.push('- Total Categories: ' + data.metrics.totalCategories);
    lines.push('- Total Unique Skills: ' + data.metrics.totalSkills);
    lines.push('- Technical Skills: ' + data.metrics.technicalCount);
    lines.push('- Business Skills: ' + data.metrics.businessCount);
    lines.push('- Most Frequent Skill: ' + data.metrics.mostFrequent.name + ' (' + data.metrics.mostFrequent.count + ' occurrences)');
    lines.push('- Distribution Score (Shannon entropy, 0-100): ' + data.metrics.distributionScore + '%');
    lines.push('');

    // Categories detail
    lines.push('## Categories & Skills');
    for (var i = 0; i < data.categories.length; i++) {
      var cat = data.categories[i];
      lines.push('### ' + cat.name + ' (' + cat.type + ', ' + cat.count + ' skills)');
      lines.push('Skills: ' + cat.skills.join(', '));
      lines.push('');
    }

    // Skill frequencies
    lines.push('## Skill Frequencies (top 30)');
    var sorted = data.skills.slice().sort(function (a, b) { return b.frequency - a.frequency; });
    var top = sorted.slice(0, 30);
    for (var s = 0; s < top.length; s++) {
      lines.push('- ' + top[s].name + ': ' + top[s].frequency + ' (Category: ' + top[s].category + ')');
    }
    lines.push('');

    // Employee data
    if (data.hasEmployeeData && data.employees) {
      lines.push('## Employee Data (' + data.employees.length + ' employees)');
      for (var e = 0; e < data.employees.length; e++) {
        var emp = data.employees[e];
        lines.push('- ' + emp.name + ' [' + emp.department + ']: ' + emp.skills.join(', '));
      }
      lines.push('');
    }

    // Department data
    if (data.hasDepartmentData && data.departments) {
      lines.push('## Department Data (' + data.departments.length + ' departments)');
      for (var d = 0; d < data.departments.length; d++) {
        var dept = data.departments[d];
        lines.push('- ' + dept.name + ': ' + dept.skillCount + ' skills, ' + dept.employees.length + ' employees');
      }
      lines.push('');
    }

    // Analysis request
    lines.push('\n---\n');
    lines.push('Please provide a comprehensive analysis covering ALL of the following sections. Use well-formatted Markdown with tables, bullet points, headers (##), and **bold** highlights where appropriate. Maintain a professional, actionable tone suitable for executive presentation.\n');

    lines.push('## Required Analysis Sections:');
    lines.push('1. **Skill Distribution Analysis** — Analyze how skills are distributed across categories. Identify concentrations and gaps.');
    lines.push('2. **Skill Gaps Identification** — Identify critical skill gaps based on industry standards and the current skill portfolio.');
    lines.push('3. **High-demand Skills Assessment** — Evaluate which skills are most prevalent and their strategic importance.');
    lines.push('4. **Missing Competencies Analysis** — Identify important industry competencies that are completely absent from the dataset.');
    lines.push('5. **Team Capability Assessment** — Evaluate overall team/organizational capability maturity.');
    lines.push('6. **Suggested Training Programs** — Recommend specific training programs with priorities and estimated timelines.');
    lines.push('7. **Recommended Hiring Priorities** — List specific roles and skills to hire for, ranked by urgency.');
    lines.push('8. **Career Development Recommendations** — Suggest career development paths based on current skill sets.');
    lines.push('9. **Workforce Readiness Score** — Provide a score from 0-100 with detailed justification.');
    lines.push('10. **Executive Summary** — A concise executive summary with key findings, top 3 recommendations, and strategic outlook.');

    if (data.hasEmployeeData) {
      lines.push('\n## Additional Employee-Level Analysis:');
      lines.push('- **Top Performers by Skill Diversity** — Identify employees with the broadest skill coverage.');
      lines.push('- **Employees with Missing Competencies** — Flag employees who may need upskilling.');
      lines.push('- **Department Capability Comparison** — Compare departments by breadth and depth of skills.');
      lines.push('- **Suggested Internal Mobility Opportunities** — Identify employees who could transition to different roles.');
      lines.push('- **Recommended Learning Roadmap** — Create a phased learning roadmap for the organization.');
    }

    lines.push('\nFormat the entire response as clean, professional Markdown. Use tables for comparisons, numbered lists for rankings, and bullet points for details.');

    return lines.join('\n');
  }

  // ── API Call ──────────────────────────────────────────────────────────

  function generate(data, apiKey) {
    var loadingEl = document.getElementById('ai-loading');
    var reportEl = document.getElementById('ai-report');

    if (loadingEl) loadingEl.classList.remove('hidden');
    if (reportEl) reportEl.classList.add('hidden');

    var prompt = buildPrompt(data);

    return fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + apiKey,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 8192
          }
        })
      }
    )
    .then(function (response) {
      if (!response.ok) {
        var status = response.status;
        if (status === 401 || status === 403) {
          throw new Error('Invalid API key (HTTP ' + status + '). Please check your Gemini API key.');
        } else if (status === 429) {
          throw new Error('Rate limit exceeded (HTTP 429). Please wait a moment and try again.');
        } else {
          throw new Error('Server error (HTTP ' + status + '). Please try again later.');
        }
      }
      return response.json();
    })
    .then(function (result) {
      if (loadingEl) loadingEl.classList.add('hidden');
      if (reportEl) reportEl.classList.remove('hidden');

      var markdown = '';
      try {
        markdown = result.candidates[0].content.parts[0].text;
      } catch (e) {
        throw new Error('Unexpected response format from Gemini API.');
      }

      return markdown;
    })
    .catch(function (err) {
      if (loadingEl) loadingEl.classList.add('hidden');
      if (reportEl) reportEl.classList.remove('hidden');

      if (typeof window.showToast === 'function') {
        window.showToast(err.message || 'Failed to generate AI report.', 'error');
      }
      throw err;
    });
  }

  // ── Report Rendering ─────────────────────────────────────────────────

  function renderReport(markdown, container) {
    if (!container) container = document.getElementById('ai-report');
    if (!container) return;

    var html = '';
    try {
      html = marked.parse(markdown);
    } catch (e) {
      html = '<pre>' + markdown + '</pre>';
    }

    // Build report with copy button
    container.innerHTML =
      '<div class="ai-report-header">' +
        '<button class="ai-copy-btn" id="ai-copy-btn" title="Copy report to clipboard">' +
          '<span class="copy-icon">📋</span> Copy Report' +
        '</button>' +
      '</div>' +
      '<div class="ai-report-content">' + html + '</div>';

    // Attach copy handler
    var copyBtn = document.getElementById('ai-copy-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        navigator.clipboard.writeText(markdown).then(function () {
          copyBtn.innerHTML = '<span class="copy-icon">✓</span> Copied!';
          setTimeout(function () {
            copyBtn.innerHTML = '<span class="copy-icon">📋</span> Copy Report';
          }, 2000);
          if (typeof window.showToast === 'function') {
            window.showToast('Report copied to clipboard!', 'success');
          }
        }).catch(function () {
          // Fallback
          var ta = document.createElement('textarea');
          ta.value = markdown;
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          copyBtn.innerHTML = '<span class="copy-icon">✓</span> Copied!';
          setTimeout(function () {
            copyBtn.innerHTML = '<span class="copy-icon">📋</span> Copy Report';
          }, 2000);
        });
      });
    }

    // Scroll into view
    container.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return {
    requestAPIKey: requestAPIKey,
    generate: generate,
    renderReport: renderReport
  };
})();
