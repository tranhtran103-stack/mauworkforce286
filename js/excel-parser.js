/**
 * ExcelParser Module
 * Parses Excel files and generates demo data for the Skill Intelligence Dashboard.
 * Depends on: XLSX (SheetJS) globally available
 */
window.ExcelParser = (function () {
  'use strict';

  // ── Taxonomy ──────────────────────────────────────────────────────────
  const TAXONOMY = {
    'Business & Product Development': [
      'Business Development',
      'Business Analysis & Reporting',
      'Business Analytics',
      'Product Owner & Product Design',
      'Research & Development (R&D)',
      'Project Management'
    ],
    'Technical & Operations': [
      'Technical Specification & CTO',
      'Backend Development',
      'Frontend Development',
      'Quality Control (QC)',
      'Operations & Logistics'
    ]
  };

  const TECHNICAL_KEYWORDS = ['dev', 'tech', 'code', 'engineering', 'software', 'qa', 'qc', 'ops', 'infra', 'devops', 'frontend', 'backend', 'data engineer', 'sre', 'security'];
  const BUSINESS_KEYWORDS = ['business', 'product', 'sales', 'market', 'manage', 'finance', 'hr', 'recruit', 'strategy', 'analyst', 'consult'];

  // ── Column detection helpers ──────────────────────────────────────────
  const COLUMN_HINTS = {
    skill: ['skill', 'competency', 'ability', 'capability'],
    category: ['category', 'group', 'domain', 'area', 'department', 'division'],
    employee: ['employee', 'name', 'person', 'staff', 'member'],
    department: ['department', 'dept', 'division', 'team', 'unit'],
    level: ['level', 'proficiency', 'rating', 'grade']
  };

  function detectColumn(headers, type) {
    const hints = COLUMN_HINTS[type];
    const lower = headers.map(function (h) { return h.toLowerCase(); });
    for (var i = 0; i < lower.length; i++) {
      for (var j = 0; j < hints.length; j++) {
        if (lower[i].indexOf(hints[j]) !== -1) {
          return headers[i];
        }
      }
    }
    return null;
  }

  // ── Category classification ───────────────────────────────────────────
  function classifyCategory(name) {
    var lower = name.toLowerCase();

    // Check exact / fuzzy match against taxonomy
    var groups = Object.keys(TAXONOMY);
    for (var g = 0; g < groups.length; g++) {
      var cats = TAXONOMY[groups[g]];
      for (var c = 0; c < cats.length; c++) {
        var catLower = cats[c].toLowerCase();
        if (lower === catLower || catLower.indexOf(lower) !== -1 || lower.indexOf(catLower) !== -1) {
          return {
            type: groups[g] === 'Technical & Operations' ? 'technical' : 'business',
            parentGroup: groups[g]
          };
        }
      }
    }

    // Keyword-based fallback
    for (var t = 0; t < TECHNICAL_KEYWORDS.length; t++) {
      if (lower.indexOf(TECHNICAL_KEYWORDS[t]) !== -1) {
        return { type: 'technical', parentGroup: 'Technical & Operations' };
      }
    }
    for (var b = 0; b < BUSINESS_KEYWORDS.length; b++) {
      if (lower.indexOf(BUSINESS_KEYWORDS[b]) !== -1) {
        return { type: 'business', parentGroup: 'Business & Product Development' };
      }
    }

    return { type: 'business', parentGroup: 'Business & Product Development' };
  }

  // ── Metrics computation ───────────────────────────────────────────────
  function computeDistributionScore(categories) {
    if (!categories || categories.length === 0) return 0;
    var total = categories.reduce(function (s, c) { return s + c.count; }, 0);
    if (total === 0) return 0;

    var entropy = 0;
    for (var i = 0; i < categories.length; i++) {
      var p = categories[i].count / total;
      if (p > 0) {
        entropy -= p * Math.log2(p);
      }
    }
    var maxEntropy = Math.log2(categories.length);
    if (maxEntropy === 0) return 100;
    return Math.round((entropy / maxEntropy) * 100);
  }

  function buildParsedData(raw, headers, skillCol, categoryCol, employeeCol, departmentCol) {
    // ── Extract unique categories & skills ────────────────────────────
    var categoryMap = {};  // catName → Set of skills
    var skillFreq = {};    // skillName → count

    for (var i = 0; i < raw.length; i++) {
      var row = raw[i];
      var skillName = row[skillCol] ? String(row[skillCol]).trim() : null;
      var catName = row[categoryCol] ? String(row[categoryCol]).trim() : 'Uncategorized';
      if (!skillName) continue;

      if (!categoryMap[catName]) categoryMap[catName] = {};
      categoryMap[catName][skillName] = true;

      skillFreq[skillName] = (skillFreq[skillName] || 0) + 1;
    }

    // Build categories array
    var categories = [];
    var catNames = Object.keys(categoryMap);
    for (var c = 0; c < catNames.length; c++) {
      var cn = catNames[c];
      var cls = classifyCategory(cn);
      var skills = Object.keys(categoryMap[cn]);
      categories.push({
        name: cn,
        type: cls.type,
        parentGroup: cls.parentGroup,
        skills: skills,
        count: skills.length
      });
    }

    // Build skills array
    var skills = [];
    var skillNames = Object.keys(skillFreq);
    for (var s = 0; s < skillNames.length; s++) {
      var sn = skillNames[s];
      // Find the category this skill belongs to
      var skillCat = 'Uncategorized';
      for (var ci = 0; ci < categories.length; ci++) {
        if (categories[ci].skills.indexOf(sn) !== -1) {
          skillCat = categories[ci].name;
          break;
        }
      }
      skills.push({ name: sn, category: skillCat, frequency: skillFreq[sn] });
    }

    // ── Employees & departments ───────────────────────────────────────
    var employees = null;
    var departments = null;
    var hasEmployeeData = false;
    var hasDepartmentData = false;

    if (employeeCol) {
      hasEmployeeData = true;
      var empMap = {}; // empName → { department, skills Set }
      for (var ei = 0; ei < raw.length; ei++) {
        var erow = raw[ei];
        var eName = erow[employeeCol] ? String(erow[employeeCol]).trim() : null;
        if (!eName) continue;
        if (!empMap[eName]) {
          empMap[eName] = {
            department: departmentCol && erow[departmentCol] ? String(erow[departmentCol]).trim() : '',
            skills: {}
          };
        }
        var eSkill = erow[skillCol] ? String(erow[skillCol]).trim() : null;
        if (eSkill) empMap[eName].skills[eSkill] = true;
      }
      employees = Object.keys(empMap).map(function (n) {
        return { name: n, department: empMap[n].department, skills: Object.keys(empMap[n].skills) };
      });
    }

    if (departmentCol) {
      hasDepartmentData = true;
      var deptMap = {}; // deptName → { skills Set, employees Set }
      for (var di = 0; di < raw.length; di++) {
        var drow = raw[di];
        var dName = drow[departmentCol] ? String(drow[departmentCol]).trim() : null;
        if (!dName) continue;
        if (!deptMap[dName]) deptMap[dName] = { skills: {}, employees: {} };
        var dSkill = drow[skillCol] ? String(drow[skillCol]).trim() : null;
        if (dSkill) deptMap[dName].skills[dSkill] = true;
        var dEmp = employeeCol && drow[employeeCol] ? String(drow[employeeCol]).trim() : null;
        if (dEmp) deptMap[dName].employees[dEmp] = true;
      }
      departments = Object.keys(deptMap).map(function (n) {
        return {
          name: n,
          skillCount: Object.keys(deptMap[n].skills).length,
          skills: Object.keys(deptMap[n].skills),
          employees: Object.keys(deptMap[n].employees)
        };
      });
    }

    // ── Metrics ──────────────────────────────────────────────────────
    var technicalCount = 0;
    var businessCount = 0;
    for (var mi = 0; mi < categories.length; mi++) {
      if (categories[mi].type === 'technical') technicalCount += categories[mi].count;
      else businessCount += categories[mi].count;
    }

    var mostFrequent = { name: 'N/A', count: 0 };
    for (var fi = 0; fi < skills.length; fi++) {
      if (skills[fi].frequency > mostFrequent.count) {
        mostFrequent = { name: skills[fi].name, count: skills[fi].frequency };
      }
    }

    var metrics = {
      totalSkills: skills.length,
      totalCategories: categories.length,
      technicalCount: technicalCount,
      businessCount: businessCount,
      mostFrequent: mostFrequent,
      distributionScore: computeDistributionScore(categories)
    };

    return {
      raw: raw,
      headers: headers,
      categories: categories,
      skills: skills,
      employees: employees,
      departments: departments,
      metrics: metrics,
      hasEmployeeData: hasEmployeeData,
      hasDepartmentData: hasDepartmentData
    };
  }

  // ── Public API ────────────────────────────────────────────────────────

  function parse(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function (e) {
        try {
          var data = new Uint8Array(e.target.result);
          var wb = XLSX.read(data, { type: 'array' });
          var sheet = wb.Sheets[wb.SheetNames[0]];
          var raw = XLSX.utils.sheet_to_json(sheet);

          if (!raw || raw.length === 0) {
            return reject(new Error('The Excel file contains no data rows.'));
          }

          var headers = Object.keys(raw[0]);
          var skillCol = detectColumn(headers, 'skill');
          var categoryCol = detectColumn(headers, 'category');
          var employeeCol = detectColumn(headers, 'employee');
          var departmentCol = detectColumn(headers, 'department');

          if (!skillCol) {
            // Fallback: use first column as skill
            skillCol = headers[0];
          }
          if (!categoryCol && headers.length > 1) {
            categoryCol = headers[1];
          } else if (!categoryCol) {
            categoryCol = null;
          }

          // If no category column, wrap everything
          if (!categoryCol) {
            for (var i = 0; i < raw.length; i++) {
              raw[i].__category__ = 'General';
            }
            categoryCol = '__category__';
          }

          var result = buildParsedData(raw, headers, skillCol, categoryCol, employeeCol, departmentCol);
          resolve(result);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = function () {
        reject(new Error('Failed to read the file.'));
      };
      reader.readAsArrayBuffer(file);
    });
  }

  function generateDemoData() {
    var demoSkills = {
      'Business Development': ['Lead Generation', 'Client Relationship Management', 'Sales Strategy', 'Market Research', 'Negotiation', 'CRM Tools'],
      'Business Analysis & Reporting': ['Requirements Gathering', 'Data Visualization', 'SWOT Analysis', 'Stakeholder Communication', 'Power BI'],
      'Business Analytics': ['SQL', 'Python Analytics', 'Tableau', 'Statistical Modeling', 'A/B Testing', 'Google Analytics', 'Data Mining'],
      'Product Owner & Product Design': ['User Story Writing', 'Wireframing', 'Figma', 'Product Roadmapping', 'UX Research', 'Competitive Analysis'],
      'Research & Development (R&D)': ['Technical Prototyping', 'Patent Research', 'Innovation Methodology', 'Experimental Design', 'Academic Research'],
      'Project Management': ['Agile/Scrum', 'JIRA', 'Risk Management', 'Resource Planning', 'Gantt Charts', 'Stakeholder Management', 'Budgeting'],
      'Technical Specification & CTO': ['System Architecture', 'Technology Roadmapping', 'Vendor Evaluation', 'Technical Documentation', 'API Design'],
      'Backend Development': ['Python', 'Node.js', 'Java', 'PostgreSQL', 'Redis', 'Docker', 'REST APIs', 'GraphQL'],
      'Frontend Development': ['React', 'TypeScript', 'CSS/SCSS', 'Vue.js', 'Responsive Design', 'Webpack'],
      'Quality Control (QC)': ['Selenium', 'Jest', 'Manual Testing', 'CI/CD Pipelines', 'Load Testing', 'Test Automation'],
      'Operations & Logistics': ['AWS', 'Kubernetes', 'Terraform', 'Monitoring (Grafana)', 'Incident Management', 'Linux Administration', 'Networking']
    };

    var departmentNames = ['Engineering', 'Product', 'Data Science', 'Marketing', 'Operations'];
    var firstNames = ['Alice', 'Bob', 'Charlie', 'Diana', 'Ethan', 'Fiona', 'George', 'Hannah', 'Ivan', 'Julia', 'Kevin', 'Lara', 'Marcus', 'Nina', 'Oscar', 'Priya', 'Quinn', 'Rachel'];
    var lastNames = ['Chen', 'Patel', 'Garcia', 'Kim', 'Nguyen', 'Johnson', 'Williams', 'Brown', 'Taylor', 'Anderson', 'Thomas', 'Jackson', 'White', 'Harris', 'Martin', 'Lee', 'Clark', 'Lewis'];

    // Build raw rows
    var raw = [];
    var allCategoryNames = Object.keys(demoSkills);
    var allSkillsList = [];

    for (var ci = 0; ci < allCategoryNames.length; ci++) {
      var catName = allCategoryNames[ci];
      var catSkills = demoSkills[catName];
      for (var si = 0; si < catSkills.length; si++) {
        allSkillsList.push({ skill: catSkills[si], category: catName });
      }
    }

    // Generate employees
    var employees = [];
    var usedNames = {};
    for (var ei = 0; ei < 18; ei++) {
      var fn, ln, fullName;
      do {
        fn = firstNames[Math.floor(Math.random() * firstNames.length)];
        ln = lastNames[Math.floor(Math.random() * lastNames.length)];
        fullName = fn + ' ' + ln;
      } while (usedNames[fullName]);
      usedNames[fullName] = true;

      var dept = departmentNames[ei % departmentNames.length];
      var numSkills = 3 + Math.floor(Math.random() * 5); // 3-7 skills
      var empSkills = [];
      var usedSkillIdx = {};
      for (var sk = 0; sk < numSkills; sk++) {
        var idx;
        do {
          idx = Math.floor(Math.random() * allSkillsList.length);
        } while (usedSkillIdx[idx]);
        usedSkillIdx[idx] = true;
        empSkills.push(allSkillsList[idx]);
      }

      employees.push({ name: fullName, department: dept, skills: empSkills.map(function (s) { return s.skill; }) });

      // Add rows
      for (var r = 0; r < empSkills.length; r++) {
        raw.push({
          'Employee': fullName,
          'Department': dept,
          'Skill': empSkills[r].skill,
          'Category': empSkills[r].category,
          'Level': ['Beginner', 'Intermediate', 'Advanced', 'Expert'][Math.floor(Math.random() * 4)]
        });
      }
    }

    // Also add standalone skill rows (ensure every skill appears at least once)
    for (var ai = 0; ai < allSkillsList.length; ai++) {
      var alreadyExists = false;
      for (var ri = 0; ri < raw.length; ri++) {
        if (raw[ri]['Skill'] === allSkillsList[ai].skill && raw[ri]['Category'] === allSkillsList[ai].category) {
          alreadyExists = true;
          break;
        }
      }
      if (!alreadyExists) {
        var randEmp = employees[Math.floor(Math.random() * employees.length)];
        raw.push({
          'Employee': randEmp.name,
          'Department': randEmp.department,
          'Skill': allSkillsList[ai].skill,
          'Category': allSkillsList[ai].category,
          'Level': ['Beginner', 'Intermediate', 'Advanced', 'Expert'][Math.floor(Math.random() * 4)]
        });
        // Also add to the employee's skills if not already there
        if (randEmp.skills.indexOf(allSkillsList[ai].skill) === -1) {
          randEmp.skills.push(allSkillsList[ai].skill);
        }
      }
    }

    var headers = ['Employee', 'Department', 'Skill', 'Category', 'Level'];
    var result = buildParsedData(raw, headers, 'Skill', 'Category', 'Employee', 'Department');
    result.hasEmployeeData = true;
    result.hasDepartmentData = true;
    return result;
  }

  return {
    parse: parse,
    generateDemoData: generateDemoData
  };
})();
