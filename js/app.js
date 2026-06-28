/**
 * App.js — Main Application Controller
 * Orchestrates all modules: ExcelParser, KPIManager, ChartManager, AIAnalysis.
 * Loaded last. Attaches nothing to window except showToast.
 */
(function () {
  'use strict';

  // ── State ─────────────────────────────────────────────────────────────

  var state = {
    currentScreen: 'upload',
    parsedData: null,
    theme: localStorage.getItem('theme') || 'dark'
  };

  // ── Initialization ────────────────────────────────────────────────────

  function init() {
    setupTheme();
    setupNavigation();
    setupUpload();
    setupAI();
  }

  // ── Theme ─────────────────────────────────────────────────────────────

  function setupTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    var toggle = document.getElementById('theme-toggle');
    if (toggle) {
      updateThemeIcon(toggle);
      toggle.addEventListener('click', function () {
        toggleTheme(toggle);
      });
    }
  }

  function toggleTheme(btn) {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem('theme', state.theme);
    updateThemeIcon(btn);

    // Re-render charts if data exists (for theme-aware colors)
    if (state.parsedData) {
      ChartManager.destroy();
      ChartManager.renderAll(state.parsedData);
    }
  }

  function updateThemeIcon(btn) {
    if (!btn) return;
    btn.innerHTML = state.theme === 'dark' ? '☀️' : '🌙';
    btn.title = state.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  }

  // ── Navigation ────────────────────────────────────────────────────────

  function setupNavigation() {
    document.querySelectorAll('.nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        var screen = btn.dataset.screen || btn.getAttribute('data-screen');
        if (screen) navigateTo(screen);
      });
    });
  }

  function navigateTo(screen) {
    state.currentScreen = screen;

    // Hide all screens
    document.querySelectorAll('.screen').forEach(function (s) {
      s.classList.remove('active');
    });

    // Show target screen
    var targetId = screen === 'ai' ? 'dashboard-screen' : screen + '-screen';
    var targetEl = document.getElementById(targetId);
    if (targetEl) targetEl.classList.add('active');

    // Scroll to AI section if navigating to AI
    if (screen === 'ai') {
      var aiSection = document.getElementById('ai-section');
      if (aiSection) {
        setTimeout(function () {
          aiSection.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      }
    }

    // Update nav active state
    document.querySelectorAll('.nav-btn').forEach(function (btn) {
      var btnScreen = btn.dataset.screen || btn.getAttribute('data-screen');
      btn.classList.toggle('active', btnScreen === screen);
    });
  }

  // ── Upload ────────────────────────────────────────────────────────────

  function setupUpload() {
    var dropZone = document.getElementById('drop-zone');
    var fileInput = document.getElementById('file-input');
    var loadDemoBtn = document.getElementById('load-demo-btn');
    var fileRemove = document.getElementById('file-remove');

    if (dropZone && fileInput) {
      // Click to upload
      dropZone.addEventListener('click', function (e) {
        // Don't trigger if clicking remove button or file info
        if (e.target.closest('#file-remove') || e.target.closest('#file-info')) return;
        fileInput.click();
      });

      // Drag & drop
      dropZone.addEventListener('dragover', function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.add('dragover');
      });

      dropZone.addEventListener('dragleave', function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove('dragover');
      });

      dropZone.addEventListener('drop', function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove('dragover');
        var file = e.dataTransfer.files[0];
        if (file) handleFile(file);
      });

      // File input change
      fileInput.addEventListener('change', function () {
        var file = fileInput.files[0];
        if (file) handleFile(file);
      });
    }

    // Remove file
    if (fileRemove) {
      fileRemove.addEventListener('click', function (e) {
        e.stopPropagation();
        resetUpload();
      });
    }

    // Demo data
    if (loadDemoBtn) {
      loadDemoBtn.addEventListener('click', loadDemoData);
    }
  }

  function handleFile(file) {
    if (!file.name.match(/\.xlsx?$/i)) {
      showToast('Please upload an Excel file (.xlsx or .xls)', 'error');
      return;
    }

    // Show file info
    var fileNameEl = document.getElementById('file-name');
    var fileInfoEl = document.getElementById('file-info');
    if (fileNameEl) fileNameEl.textContent = file.name;
    if (fileInfoEl) fileInfoEl.classList.remove('hidden');

    showToast('Parsing Excel file...', 'info');

    ExcelParser.parse(file).then(function (data) {
      state.parsedData = data;
      showToast(
        'Successfully parsed ' + data.metrics.totalSkills + ' skills across ' + data.metrics.totalCategories + ' categories',
        'success'
      );
      activateDashboard();
    }).catch(function (err) {
      showToast('Failed to parse Excel file: ' + err.message, 'error');
      console.error(err);
    });
  }

  function loadDemoData() {
    var data = ExcelParser.generateDemoData();
    state.parsedData = data;
    showToast('Demo data loaded successfully!', 'success');
    activateDashboard();
  }

  function activateDashboard() {
    // Enable nav buttons
    var navDash = document.getElementById('nav-dashboard');
    var navAI = document.getElementById('nav-ai-report');
    if (navDash) navDash.disabled = false;
    if (navAI) navAI.disabled = false;

    // Render dashboard
    ChartManager.destroy();
    KPIManager.render(state.parsedData, document.getElementById('kpi-grid'));
    ChartManager.renderAll(state.parsedData);

    // Navigate to dashboard
    navigateTo('dashboard');
  }

  function resetUpload() {
    var fileInfoEl = document.getElementById('file-info');
    var fileInput = document.getElementById('file-input');
    if (fileInfoEl) fileInfoEl.classList.add('hidden');
    if (fileInput) fileInput.value = '';

    state.parsedData = null;

    var navDash = document.getElementById('nav-dashboard');
    var navAI = document.getElementById('nav-ai-report');
    if (navDash) navDash.disabled = true;
    if (navAI) navAI.disabled = true;

    ChartManager.destroy();
  }

  // ── AI Report ─────────────────────────────────────────────────────────

  function setupAI() {
    var btn = document.getElementById('ai-generate-btn');
    if (btn) {
      btn.addEventListener('click', generateAIReport);
    }
  }

  function generateAIReport() {
    if (!state.parsedData) {
      showToast('Please upload data first', 'error');
      return;
    }

    var apiKey = sessionStorage.getItem('gemini_api_key');

    function runGenerate(key) {
      AIAnalysis.generate(state.parsedData, key).then(function (markdown) {
        AIAnalysis.renderReport(markdown, document.getElementById('ai-report'));
        showToast('AI report generated successfully!', 'success');
      }).catch(function (err) {
        if (err.message && (err.message.indexOf('401') !== -1 || err.message.indexOf('403') !== -1)) {
          sessionStorage.removeItem('gemini_api_key');
          showToast('Invalid API key. Please try again.', 'error');
        } else {
          showToast('Failed to generate report: ' + (err.message || 'Unknown error'), 'error');
        }
      });
    }

    if (apiKey) {
      runGenerate(apiKey);
    } else {
      AIAnalysis.requestAPIKey().then(function (key) {
        if (!key) return;
        runGenerate(key);
      });
    }
  }

  // ── Toast Notifications ───────────────────────────────────────────────

  function showToast(message, type) {
    type = type || 'info';
    var container = document.getElementById('toast-container');
    if (!container) return;

    var toast = document.createElement('div');
    toast.className = 'toast ' + type;

    var icons = { success: '✓', error: '✕', info: 'ℹ' };
    var icon = icons[type] || icons.info;

    toast.innerHTML =
      '<span class="toast-icon">' + icon + '</span>' +
      '<span class="toast-message">' + message + '</span>';

    container.appendChild(toast);

    // Auto-dismiss after 4 seconds
    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100px)';
      setTimeout(function () {
        if (toast.parentNode) toast.remove();
      }, 300);
    }, 4000);
  }

  // Make showToast globally available for other modules
  window.showToast = showToast;

  // ── Bootstrap ─────────────────────────────────────────────────────────

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
