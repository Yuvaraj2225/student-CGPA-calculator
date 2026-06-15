// Aura CGPA Calculator - Core Logic & Application Controller

// --- Grading Scales Mapping Definition ---
const SCALE_4_GRADES = {
  'A': 4.0,
  'A-': 3.7,
  'B+': 3.3,
  'B': 3.0,
  'B-': 2.7,
  'C+': 2.3,
  'C': 2.0,
  'C-': 1.7,
  'D+': 1.3,
  'D': 1.0,
  'F': 0.0
};

const SCALE_10_GRADES = {
  'O': 10.0,
  'A+': 9.0,
  'A': 8.0,
  'B+': 7.0,
  'B': 6.0,
  'C': 5.0,
  'P': 4.0,
  'F': 0.0
};

// Default Starting State (to wow the user at first load)
const DEFAULT_STATE = {
  semesters: [
    {
      id: 'sem-1',
      name: 'Semester 1',
      collapsed: false,
      courses: [
        { id: 'c1', name: 'Introduction to Computer Science', credits: 4, grade: 'A' },
        { id: 'c2', name: 'Calculus I', credits: 4, grade: 'B+' },
        { id: 'c3', name: 'Physics & Lab', credits: 3, grade: 'A-' },
        { id: 'c4', name: 'College Composition', credits: 3, grade: 'B' }
      ]
    },
    {
      id: 'sem-2',
      name: 'Semester 2',
      collapsed: false,
      courses: [
        { id: 'c5', name: 'Data Structures & Algorithms', credits: 4, grade: 'A' },
        { id: 'c6', name: 'Discrete Mathematics', credits: 3, grade: 'A' },
        { id: 'c7', name: 'Digital Logic Circuits', credits: 4, grade: 'B-' },
        { id: 'c8', name: 'Technical Writing', credits: 2, grade: 'A' }
      ]
    }
  ],
  activeScale: '4.0',
  targetCgpa: 3.70,
  theme: 'dark' // Default to stunning dark mode
};

// Global App State
let state = null;
let charts = {
  trend: null,
  distribution: null
};

// --- DOM References Helper ---
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

// --- Initialization & LocalStorage Logic ---
function initApp() {
  // Load state from local storage or use default
  const savedState = localStorage.getItem('aura-cgpa-data');
  if (savedState) {
    try {
      state = JSON.parse(savedState);
      // Ensure all fields exist
      if (!state.semesters) state.semesters = [];
      if (!state.activeScale) state.activeScale = '4.0';
      if (!state.targetCgpa) state.targetCgpa = 3.50;
      if (!state.theme) state.theme = 'dark';
    } catch (e) {
      console.error('Error loading state from localStorage, resetting to default:', e);
      state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  } else {
    // Fresh user - load default dashboard samples
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  }

  // Apply theme initial
  applyTheme(state.theme);
  
  // Set view controls
  setupNavigation();
  
  // Initialize dynamic content
  renderApp();
  
  // Bind standard events
  setupEventListeners();

  // Show welcome toast if it's first load
  if (!savedState) {
    showToast('Welcome to Aura CGPA! Loaded sample demo data.', 'info');
  }
}

function saveState() {
  localStorage.setItem('aura-cgpa-data', JSON.stringify(state));
}

// --- Theme Management ---
function applyTheme(theme) {
  state.theme = theme;
  const isDark = theme === 'dark';
  
  if (isDark) {
    document.documentElement.classList.add('dark');
    $('#theme-checkbox').checked = true;
    $('#theme-icon-sun').style.display = 'block';
    $('#theme-icon-moon').style.display = 'none';
  } else {
    document.documentElement.classList.remove('dark');
    $('#theme-checkbox').checked = false;
    $('#theme-icon-sun').style.display = 'none';
    $('#theme-icon-moon').style.display = 'block';
  }
}

// --- Navigation Controller ---
function setupNavigation() {
  const navItems = $$('.nav-menu .nav-item');
  
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const targetView = item.dataset.target;
      switchView(targetView);
      
      // Close sidebar on mobile
      $('#sidebar').classList.remove('mobile-open');
    });
  });

  // Mobile navigation button
  $('#menu-toggle-btn').addEventListener('click', () => {
    $('#sidebar').classList.toggle('mobile-open');
  });

  // Clicking outside sidebar closes sidebar on mobile
  document.addEventListener('click', (e) => {
    const sidebar = $('#sidebar');
    const toggleBtn = $('#menu-toggle-btn');
    if (window.innerWidth <= 768 && 
        !sidebar.contains(e.target) && 
        !toggleBtn.contains(e.target) && 
        sidebar.classList.contains('mobile-open')) {
      sidebar.classList.remove('mobile-open');
    }
  });
}

function switchView(viewName) {
  // Update nav menu active states
  $$('.nav-menu .nav-item').forEach(item => {
    if (item.dataset.target === viewName) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  // Hide all sections
  $$('.view-section').forEach(section => {
    section.classList.remove('active');
  });

  // Show target section
  const targetSection = $(`#view-${viewName}`);
  if (targetSection) {
    targetSection.classList.add('active');
  }

  // Update Header text
  const viewTitle = $('#view-title');
  const viewSubtitle = $('#view-subtitle');
  
  if (viewName === 'dashboard') {
    viewTitle.textContent = 'Dashboard';
    viewSubtitle.textContent = 'Welcome back! Here is your academic performance overview.';
    // Update charts dimensions upon visible
    setTimeout(updateCharts, 50);
  } else if (viewName === 'semesters') {
    viewTitle.textContent = 'Semesters';
    viewSubtitle.textContent = 'Manage individual semesters, grades, and edit subjects.';
  } else if (viewName === 'settings') {
    viewTitle.textContent = 'Settings';
    viewSubtitle.textContent = 'Configure grade scale parameters and data backups.';
    renderSettings();
  }
}

// --- Dynamic Render Operations ---
function renderApp() {
  calculateAndRenderMetrics();
  renderSemestersView();
  updateCharts();
}

// Helper to get grade points mapping object based on active scale
function getGradePointsMap() {
  return state.activeScale === '4.0' ? SCALE_4_GRADES : SCALE_10_GRADES;
}

// Core Calculations Engine
function calculateAndRenderMetrics() {
  const gradePointsMap = getGradePointsMap();
  let totalGradePointsCredits = 0;
  let totalCredits = 0;
  let totalCourses = 0;
  
  state.semesters.forEach(sem => {
    let semGradePointsCredits = 0;
    let semCredits = 0;
    
    sem.courses.forEach(course => {
      const grade = course.grade;
      const points = gradePointsMap[grade] !== undefined ? gradePointsMap[grade] : 0;
      const credits = parseFloat(course.credits) || 0;
      
      semGradePointsCredits += points * credits;
      semCredits += credits;
      totalCourses++;
    });
    
    // Save semester summary calculations in state (transient)
    sem.gpa = semCredits > 0 ? (semGradePointsCredits / semCredits) : 0;
    sem.totalCredits = semCredits;
    
    totalGradePointsCredits += semGradePointsCredits;
    totalCredits += semCredits;
  });
  
  const overallCgpa = totalCredits > 0 ? (totalGradePointsCredits / totalCredits) : 0;
  
  // Render values to DOM
  const precision = state.activeScale === '4.0' ? 2 : 2;
  const maxScaleVal = parseFloat(state.activeScale);
  
  $('#dashboard-cgpa').textContent = overallCgpa.toFixed(precision);
  $('#dashboard-credits').textContent = totalCredits;
  $('#dashboard-semesters').textContent = state.semesters.length;
  $('#dashboard-courses').textContent = totalCourses;
  
  // Update values in Inputs
  $('#input-target-gpa').max = maxScaleVal;
  $('#settings-target-gpa').max = maxScaleVal;
  $('#input-target-gpa').value = state.targetCgpa.toFixed(precision);
  $('#settings-target-gpa').value = state.targetCgpa.toFixed(precision);
  
  // Update Target Circular Ring Progress
  const percent = state.targetCgpa > 0 ? Math.min(100, (overallCgpa / state.targetCgpa) * 100) : 0;
  $('#target-percentage-val').textContent = `${Math.round(percent)}%`;
  
  const circle = $('#target-progress-circle');
  // Circular outline length is ~440. Calculate strokeDashoffset
  const offset = 440 - (440 * (percent / 100));
  circle.style.strokeDashoffset = offset;
  
  // Render dynamic badge indicator
  const targetStatus = $('#target-status-text');
  if (overallCgpa >= state.targetCgpa && overallCgpa > 0) {
    targetStatus.textContent = 'Target Achieved! 🎉';
    targetStatus.style.color = 'var(--success)';
  } else if (overallCgpa >= state.targetCgpa - 0.2 && overallCgpa > 0) {
    targetStatus.textContent = 'On Track (Close)';
    targetStatus.style.color = 'var(--warning)';
  } else if (overallCgpa > 0) {
    targetStatus.textContent = 'Needs Improvement';
    targetStatus.style.color = 'var(--danger)';
  } else {
    targetStatus.textContent = 'No Data Available';
    targetStatus.style.color = 'var(--text-secondary)';
  }
}

// Render Semesters Management View list
function renderSemestersView() {
  const container = $('#semesters-list-container');
  const emptyState = $('#semester-empty-state');
  
  if (state.semesters.length === 0) {
    container.innerHTML = '';
    emptyState.style.display = 'flex';
    return;
  }
  
  emptyState.style.display = 'none';
  container.innerHTML = '';
  
  const gradePointsMap = getGradePointsMap();
  const precision = state.activeScale === '4.0' ? 2 : 2;
  
  state.semesters.forEach((sem, semIndex) => {
    const isCollapsed = sem.collapsed ? 'collapsed' : '';
    
    // Determine status colors for semester badge
    let gpaColorClass = 'danger';
    if (sem.gpa >= (parseFloat(state.activeScale) * 0.85)) {
      gpaColorClass = 'success';
    } else if (sem.gpa >= (parseFloat(state.activeScale) * 0.7)) {
      gpaColorClass = 'warning';
    } else if (sem.gpa === 0 && sem.totalCredits === 0) {
      gpaColorClass = '';
    }
    
    const semEl = document.createElement('div');
    semEl.className = `card semester-card ${isCollapsed}`;
    semEl.dataset.id = sem.id;
    
    let rowsHtml = '';
    if (sem.courses.length === 0) {
      rowsHtml = `
        <tr>
          <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">
            No subjects added to this semester yet. Use form below.
          </td>
        </tr>
      `;
    } else {
      sem.courses.forEach((course) => {
        const points = gradePointsMap[course.grade] !== undefined ? gradePointsMap[course.grade] : 0;
        rowsHtml += `
          <tr class="course-row" data-course-id="${course.id}">
            <td>${escapeHTML(course.name)}</td>
            <td>${course.credits}</td>
            <td><span class="grade-badge-display">${course.grade}</span></td>
            <td>${points.toFixed(1)}</td>
            <td class="course-actions-cell">
              <button class="btn btn-secondary btn-icon-only btn-sm btn-delete-course" title="Delete Course" data-sem-id="${sem.id}" data-course-id="${course.id}">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/></svg>
              </button>
            </td>
          </tr>
        `;
      });
    }
    
    // Construct Options list for grade letters select depending on active system
    let gradeOptions = '';
    Object.keys(gradePointsMap).forEach(gradeKey => {
      gradeOptions += `<option value="${gradeKey}">${gradeKey} (${gradePointsMap[gradeKey].toFixed(1)} pts)</option>`;
    });
    
    semEl.innerHTML = `
      <div class="semester-card-header" data-id="${sem.id}">
        <div class="semester-info-block">
          <div class="semester-chevron">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m6 9 6 6 6-6"/></svg>
          </div>
          <span class="semester-title">${escapeHTML(sem.name)}</span>
          <span class="semester-gpa-badge ${gpaColorClass}">GPA: ${sem.totalCredits > 0 ? sem.gpa.toFixed(precision) : '0.00'}</span>
        </div>
        
        <div class="semester-actions">
          <div class="semester-stats">
            <span>Credits: ${sem.totalCredits}</span>
            <span>Subjects: ${sem.courses.length}</span>
          </div>
          <button class="btn btn-danger btn-icon-only btn-sm btn-delete-sem" title="Delete Semester" data-id="${sem.id}">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/></svg>
          </button>
        </div>
      </div>
      
      <div class="semester-card-body">
        <div class="course-table-wrapper">
          <table class="course-table">
            <thead>
              <tr>
                <th>Subject / Course Name</th>
                <th>Credits</th>
                <th>Grade</th>
                <th>Points Value</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
        
        <!-- Add Course Form -->
        <form class="add-course-form" data-sem-id="${sem.id}">
          <div class="input-group">
            <label>Subject / Course Name</label>
            <input type="text" class="input-control course-name-input" placeholder="e.g. Applied Physics" required>
          </div>
          <div class="input-group">
            <label>Credits</label>
            <input type="number" step="0.5" min="0.5" max="20" class="input-control course-credits-input" placeholder="e.g. 4" required>
          </div>
          <div class="input-group">
            <label>Grade Earned</label>
            <select class="input-control course-grade-select">
              ${gradeOptions}
            </select>
          </div>
          <button type="submit" class="btn btn-primary" style="height: 42px;">
            <svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 5v14M5 12h14"/></svg>
            Add Subject
          </button>
        </form>
      </div>
    `;
    
    container.appendChild(semEl);
  });
  
  bindSemesterCardEvents();
}

// Bind event listeners specific to dynamically rendered semester accordion cards
function bindSemesterCardEvents() {
  // Accordion toggle click header
  $$('.semester-card-header').forEach(header => {
    header.addEventListener('click', (e) => {
      // Prevent accordion collapse if clicking delete buttons
      if (e.target.closest('.btn-delete-sem')) return;
      
      const semId = header.dataset.id;
      const sem = state.semesters.find(s => s.id === semId);
      if (sem) {
        sem.collapsed = !sem.collapsed;
        saveState();
        
        // Directly toggle class on card element to animate fast without re-rendering everything
        const card = header.closest('.semester-card');
        card.classList.toggle('collapsed');
      }
    });
  });

  // Delete Course Clicked
  $$('.btn-delete-course').forEach(btn => {
    btn.addEventListener('click', () => {
      const semId = btn.dataset.semId;
      const courseId = btn.dataset.courseId;
      
      const sem = state.semesters.find(s => s.id === semId);
      if (sem) {
        sem.courses = sem.courses.filter(c => c.id !== courseId);
        saveState();
        renderApp();
        showToast('Subject deleted successfully.', 'success');
      }
    });
  });

  // Delete Semester Clicked
  $$('.btn-delete-sem').forEach(btn => {
    btn.addEventListener('click', () => {
      const semId = btn.dataset.id;
      const sem = state.semesters.find(s => s.id === semId);
      
      if (confirm(`Are you sure you want to delete ${sem.name} and all its subjects?`)) {
        state.semesters = state.semesters.filter(s => s.id !== semId);
        saveState();
        renderApp();
        showToast('Semester deleted successfully.', 'success');
      }
    });
  });

  // Inline Add Course Form Submission
  $$('.add-course-form').forEach(form => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const semId = form.dataset.semId;
      
      const nameInput = form.querySelector('.course-name-input');
      const creditsInput = form.querySelector('.course-credits-input');
      const gradeSelect = form.querySelector('.course-grade-select');
      
      const name = nameInput.value.trim();
      const credits = parseFloat(creditsInput.value);
      const grade = gradeSelect.value;
      
      // Verification
      if (!name) {
        showToast('Subject name cannot be blank.', 'error');
        return;
      }
      if (isNaN(credits) || credits <= 0) {
        showToast('Credits must be a positive number.', 'error');
        return;
      }
      
      const sem = state.semesters.find(s => s.id === semId);
      if (sem) {
        const newCourse = {
          id: 'c-' + Date.now() + Math.random().toString(36).substr(2, 5),
          name,
          credits,
          grade
        };
        
        sem.courses.push(newCourse);
        saveState();
        renderApp();
        showToast(`Added ${name} to ${sem.name}!`, 'success');
      }
    });
  });
}

// Render Settings scale mappings in read-only visual formats
function renderSettings() {
  const tbody = $('#grade-points-settings-body');
  tbody.innerHTML = '';
  
  const gradePointsMap = getGradePointsMap();
  
  Object.keys(gradePointsMap).forEach(key => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="grade-badge-display">${key}</span></td>
      <td><strong>${gradePointsMap[key].toFixed(1)}</strong></td>
    `;
    tbody.appendChild(tr);
  });
}

// --- Dynamic Visual Charts Engine ---
function updateCharts() {
  // Prevent rendering if not on dashboard
  const activeSection = $('.view-section.active');
  if (!activeSection || activeSection.id !== 'view-dashboard') return;

  const ctxTrend = $('#gpaTrendChart');
  const ctxDist = $('#gradeDistChart');
  
  if (!ctxTrend || !ctxDist) return;

  const isDark = state.theme === 'dark';
  
  // Set theme colors depending on light/dark mode
  const labelColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(226, 232, 240, 0.5)';
  const primaryGradientColorStart = 'rgba(99, 102, 241, 0.4)';
  const primaryGradientColorEnd = 'rgba(99, 102, 241, 0.0)';
  
  // --- GPA Trend Line Chart ---
  const trendLabels = state.semesters.map(s => s.name);
  const trendData = state.semesters.map(s => s.gpa);
  
  // Clear badge
  const trendBadge = $('#chart-trend-badge');
  if (state.semesters.length > 0) {
    const precision = state.activeScale === '4.0' ? 2 : 2;
    const latestGpa = trendData[trendData.length - 1];
    trendBadge.style.display = 'inline-block';
    trendBadge.textContent = `Latest GPA: ${latestGpa.toFixed(precision)}`;
  } else {
    trendBadge.style.display = 'none';
  }

  if (charts.trend) {
    charts.trend.destroy();
  }

  // Create gradient background
  const trendCtx = ctxTrend.getContext('2d');
  const gradient = trendCtx.createLinearGradient(0, 0, 0, 240);
  gradient.addColorStop(0, primaryGradientColorStart);
  gradient.addColorStop(1, primaryGradientColorEnd);

  charts.trend = new Chart(ctxTrend, {
    type: 'line',
    data: {
      labels: trendLabels.length > 0 ? trendLabels : ['No Data'],
      datasets: [{
        label: 'GPA',
        data: trendData.length > 0 ? trendData : [0],
        borderColor: '#6366f1',
        borderWidth: 3.5,
        backgroundColor: gradient,
        fill: true,
        tension: 0.35,
        pointBackgroundColor: '#a855f7',
        pointBorderColor: isDark ? '#090d16' : '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 6,
        pointHoverRadius: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          padding: 10,
          backgroundColor: isDark ? '#1e293b' : '#ffffff',
          titleColor: isDark ? '#f8fafc' : '#0f172a',
          bodyColor: isDark ? '#94a3b8' : '#475569',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0,0,0,0.05)',
          borderWidth: 1,
          displayColors: false,
          callbacks: {
            label: function(context) {
              return `GPA: ${context.parsed.y.toFixed(2)}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: labelColor, font: { family: 'Plus Jakarta Sans', weight: '600' } }
        },
        y: {
          grid: { color: gridColor },
          ticks: { color: labelColor, font: { family: 'Plus Jakarta Sans', weight: '600' } },
          min: 0,
          max: parseFloat(state.activeScale)
        }
      }
    }
  });

  // --- Grade Letter Distribution Doughnut Chart ---
  const gradeCounts = {};
  // Fill all grades in standard map to prevent layout jump
  const gradePointsMap = getGradePointsMap();
  Object.keys(gradePointsMap).forEach(g => gradeCounts[g] = 0);
  
  // Count course grades
  let totalValidCourses = 0;
  state.semesters.forEach(s => {
    s.courses.forEach(c => {
      if (gradeCounts[c.grade] !== undefined) {
        gradeCounts[c.grade]++;
        totalValidCourses++;
      }
    });
  });

  // Only filter out grades that have 0 entries so chart is clean, unless total count is 0
  const distLabels = [];
  const distData = [];
  
  Object.keys(gradeCounts).forEach(g => {
    if (gradeCounts[g] > 0 || totalValidCourses === 0) {
      distLabels.push(g);
      distData.push(gradeCounts[g]);
    }
  });

  if (charts.distribution) {
    charts.distribution.destroy();
  }

  // Predefined gorgeous visual gradients for Doughnut sections
  const donutColors = [
    '#6366f1', // Indigo
    '#a855f7', // Purple
    '#10b981', // Green/Emerald
    '#f59e0b', // Amber/Yellow
    '#ec4899', // Pink
    '#3b82f6', // Blue
    '#ef4444', // Red
    '#14b8a6', // Teal
    '#64748b', // Slate
    '#f97316'  // Orange
  ];

  charts.distribution = new Chart(ctxDist, {
    type: 'doughnut',
    data: {
      labels: distLabels.length > 0 ? distLabels : ['No Courses'],
      datasets: [{
        data: distData.length > 0 ? distData : [1],
        backgroundColor: distData.length > 0 ? donutColors.slice(0, distLabels.length) : ['rgba(148, 163, 184, 0.1)'],
        borderWidth: isDark ? 2 : 1.5,
        borderColor: isDark ? '#090d16' : '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: labelColor,
            font: { family: 'Plus Jakarta Sans', weight: '600', size: 11 },
            boxWidth: 12,
            padding: 12
          }
        },
        tooltip: {
          backgroundColor: isDark ? '#1e293b' : '#ffffff',
          titleColor: isDark ? '#f8fafc' : '#0f172a',
          bodyColor: isDark ? '#94a3b8' : '#475569',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0,0,0,0.05)',
          borderWidth: 1,
          callbacks: {
            label: function(context) {
              if (totalValidCourses === 0) return 'No Courses Added';
              const val = context.parsed;
              const pct = ((val / totalValidCourses) * 100).toFixed(1);
              return `Count: ${val} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

// --- Interactive Toast Notification Utility ---
function showToast(message, type = 'info') {
  const container = $('#toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  // Icon SVGs
  let iconSvg = '';
  if (type === 'success') {
    iconSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m22 4-10 10.01-3-3"/></svg>';
  } else if (type === 'error') {
    iconSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>';
  } else if (type === 'warning') {
    iconSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
  } else {
    iconSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
  }

  toast.innerHTML = `
    <div class="toast-icon">${iconSvg}</div>
    <div class="toast-message">${message}</div>
    <button class="toast-close">&times;</button>
  `;

  container.appendChild(toast);

  // Auto remove toast
  const autoTimeout = setTimeout(() => {
    toast.classList.add('fade-out');
    toast.addEventListener('animationend', () => toast.remove());
  }, 4000);

  // Manual close bind
  toast.querySelector('.toast-close').addEventListener('click', () => {
    clearTimeout(autoTimeout);
    toast.remove();
  });
}

// --- Modals Controller Handler ---
function showModal(modalId) {
  const modal = $(`#${modalId}`);
  if (modal) {
    modal.classList.add('active');
  }
}

function hideModal(modalId) {
  const modal = $(`#${modalId}`);
  if (modal) {
    modal.classList.remove('active');
  }
}

// --- Input Validations & Actions Events ---
function setupEventListeners() {
  // Theme Toggle Event
  $('#theme-checkbox').addEventListener('change', (e) => {
    const newTheme = e.target.checked ? 'dark' : 'light';
    applyTheme(newTheme);
    saveState();
    
    // Smoothly re-render charts to align theme grid colors
    updateCharts();
    showToast(`Switched to ${newTheme} mode!`, 'info');
  });

  // Global Target GPA Inputs
  $('#input-target-gpa').addEventListener('change', (e) => {
    const val = parseFloat(e.target.value);
    const maxVal = parseFloat(state.activeScale);
    if (!isNaN(val) && val >= 0 && val <= maxVal) {
      state.targetCgpa = val;
      saveState();
      calculateAndRenderMetrics();
      showToast(`Target CGPA updated to ${val.toFixed(2)}`, 'success');
    } else {
      showToast(`Please enter a valid target between 0 and ${maxVal}`, 'error');
      e.target.value = state.targetCgpa.toFixed(2);
    }
  });

  // Settings view Target GPA updates
  $('#settings-target-gpa').addEventListener('change', (e) => {
    const val = parseFloat(e.target.value);
    const maxVal = parseFloat(state.activeScale);
    if (!isNaN(val) && val >= 0 && val <= maxVal) {
      state.targetCgpa = val;
      saveState();
      calculateAndRenderMetrics();
      showToast(`Target CGPA updated to ${val.toFixed(2)}`, 'success');
    } else {
      showToast(`Please enter a valid target between 0 and ${maxVal}`, 'error');
      e.target.value = state.targetCgpa.toFixed(2);
    }
  });

  // --- Add Semester Modal Event Actions ---
  $('#quick-add-sem-btn').addEventListener('click', () => {
    $('#new-sem-name').value = `Semester ${state.semesters.length + 1}`;
    $('#new-sem-name').classList.remove('error');
    showModal('add-semester-modal');
  });

  $('#btn-add-semester').addEventListener('click', () => {
    $('#new-sem-name').value = `Semester ${state.semesters.length + 1}`;
    $('#new-sem-name').classList.remove('error');
    showModal('add-semester-modal');
  });

  $('#btn-create-first-sem').addEventListener('click', () => {
    $('#new-sem-name').value = 'Semester 1';
    $('#new-sem-name').classList.remove('error');
    showModal('add-semester-modal');
  });

  const hideAddSemModal = () => {
    hideModal('add-semester-modal');
    $('#new-sem-name-error').style.display = 'none';
  };

  $('#close-add-sem-modal').addEventListener('click', hideAddSemModal);
  $('#btn-cancel-add-sem').addEventListener('click', hideAddSemModal);

  $('#btn-confirm-add-sem').addEventListener('click', () => {
    const input = $('#new-sem-name');
    const name = input.value.trim();
    
    if (!name) {
      input.classList.add('error');
      $('#new-sem-name-error').style.display = 'block';
      return;
    }
    
    const newSem = {
      id: 'sem-' + Date.now(),
      name: name,
      collapsed: false,
      courses: []
    };
    
    state.semesters.push(newSem);
    saveState();
    renderApp();
    hideAddSemModal();
    showToast(`Semester "${name}" created!`, 'success');
    
    // Automatically switch to semesters view to inspect details
    switchView('semesters');
  });

  // --- Settings scale system changer ---
  $$('.scale-card').forEach(card => {
    card.addEventListener('click', () => {
      const selectedScale = card.dataset.scale;
      if (selectedScale === state.activeScale) return;
      
      const hasCourses = state.semesters.some(s => s.courses.length > 0);
      let proceed = true;
      
      if (hasCourses) {
        proceed = confirm(
          `Changing scale system to ${selectedScale} might invalidate current letter grades (e.g. O grade is only valid on 10.0 scale). Would you like to clear existing subjects or convert? (Grades that do not fit will default to F point values).`
        );
      }
      
      if (proceed) {
        // Toggle selected radio inside card
        $$('.scale-card').forEach(sc => sc.classList.remove('active'));
        card.classList.add('active');
        card.querySelector('input[type="radio"]').checked = true;
        
        state.activeScale = selectedScale;
        
        // Reset target defaults standard scale limits
        state.targetCgpa = selectedScale === '4.0' ? 3.50 : 8.50;
        
        // Sanitize existing courses if scale mapping changes
        const currentMap = getGradePointsMap();
        state.semesters.forEach(s => {
          s.courses.forEach(c => {
            if (currentMap[c.grade] === undefined) {
              // Convert grade letter standard to default first element or F
              c.grade = 'F';
            }
          });
        });
        
        saveState();
        renderApp();
        renderSettings();
        showToast(`Grading scale changed to ${selectedScale} scale!`, 'success');
      }
    });
  });

  // --- Import / Export / Reset Modal binders ---
  
  // Export Clicked
  const triggerExport = () => {
    $('#export-text-area').value = JSON.stringify(state, null, 2);
    showModal('export-data-modal');
  };
  
  $('#quick-export-btn').addEventListener('click', triggerExport);
  $('#data-export-box').addEventListener('click', triggerExport);
  
  $('#close-export-modal').addEventListener('click', () => hideModal('export-data-modal'));
  $('#btn-close-export').addEventListener('click', () => hideModal('export-data-modal'));
  
  $('#btn-copy-export').addEventListener('click', () => {
    const textarea = $('#export-text-area');
    textarea.select();
    try {
      document.execCommand('copy');
      showToast('Payload copied to clipboard!', 'success');
    } catch (err) {
      showToast('Failed to copy. Please select and copy manually.', 'error');
    }
  });

  // Import Clicked
  $('#data-import-box').addEventListener('click', () => {
    $('#import-text-area').value = '';
    $('#import-error-feedback').style.display = 'none';
    showModal('import-data-modal');
  });

  $('#close-import-modal').addEventListener('click', () => hideModal('import-data-modal'));
  $('#btn-cancel-import').addEventListener('click', () => hideModal('import-data-modal'));

  $('#btn-confirm-import').addEventListener('click', () => {
    const area = $('#import-text-area');
    const value = area.value.trim();
    
    if (!value) {
      showToast('Data payload cannot be empty.', 'error');
      return;
    }

    try {
      const parsed = JSON.parse(value);
      
      // Basic validations of structure
      if (typeof parsed !== 'object' || parsed === null || !Array.isArray(parsed.semesters)) {
        throw new Error('Semesters field is not a valid array');
      }
      
      // Merge values safely
      state.semesters = parsed.semesters;
      state.activeScale = parsed.activeScale || '4.0';
      state.targetCgpa = parseFloat(parsed.targetCgpa) || (state.activeScale === '4.0' ? 3.50 : 8.50);
      state.theme = parsed.theme || 'dark';
      
      saveState();
      applyTheme(state.theme);
      renderApp();
      hideModal('import-data-modal');
      showToast('Academic configurations restored successfully!', 'success');
      
      // Sync UI Settings checks
      const targetRadio = state.activeScale === '4.0' ? '#radio-scale-4' : '#radio-scale-10';
      const targetCard = state.activeScale === '4.0' ? '#scale-card-4' : '#scale-card-10';
      
      $$('.scale-card').forEach(sc => sc.classList.remove('active'));
      $(targetCard).classList.add('active');
      $(targetRadio).checked = true;

      switchView('dashboard');
    } catch (e) {
      $('#import-error-feedback').style.display = 'block';
      showToast('Error loading file. Check JSON structure validity.', 'error');
    }
  });

  // Reset Clicked
  $('#data-reset-box').addEventListener('click', () => {
    showModal('reset-confirm-modal');
  });

  $('#close-reset-modal').addEventListener('click', () => hideModal('reset-confirm-modal'));
  $('#btn-cancel-reset').addEventListener('click', () => hideModal('reset-confirm-modal'));

  $('#btn-confirm-reset').addEventListener('click', () => {
    // Clear state completely
    state = {
      semesters: [],
      activeScale: '4.0',
      targetCgpa: 3.50,
      theme: 'dark'
    };
    saveState();
    applyTheme('dark');
    renderApp();
    hideModal('reset-confirm-modal');
    showToast('Database wiped successfully.', 'success');
    
    // Sync Settings elements
    $$('.scale-card').forEach(sc => sc.classList.remove('active'));
    $('#scale-card-4').classList.add('active');
    $('#radio-scale-4').checked = true;
    
    switchView('dashboard');
  });

  // Window Resize Updates charts bounds
  window.addEventListener('resize', () => {
    // Throttled update charts
    clearTimeout(window.resizeTimer);
    window.resizeTimer = setTimeout(updateCharts, 250);
  });
}

// --- Security Helper ---
function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

// Start application process
window.addEventListener('DOMContentLoaded', initApp);
