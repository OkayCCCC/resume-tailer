const SAMPLE_RESUME = `林晓明
138-0013-8000 | linxiaoming@example.com | 上海 | 4年工作经验

个人简介
4年互联网产品与数据运营经验，擅长从 0 到 1 推进功能落地与日常数据分析工作，具备良好的跨团队沟通能力。

专业技能
SQL、Excel、Axure、Figma、用户调研、A/B测试、数据分析、项目推进

工作经历
星辰科技有限公司 | 产品经理 | 2023.03 - 至今
- 负责公司核心 SaaS 平台日常后台功能迭代与需求文档撰写。
- 参与用户注册与转化漏斗优化，通过调整引导流程使新用户首日激活率提升 18%。
- 协调研发、测试、设计团队推进版本上线，保证双周迭代准时交付。

云帆数据科技 | 产品助理 | 2021.07 - 2023.02
- 负责客服工单系统搭建和日常业务数据报表输出。
- 整理客户反馈并推动高频问题解决，减少重复咨询。

项目经历
AI 智能客服工作流改造项目 | 项目负责人 | 2024.04 - 2024.10
- 参与引入大模型自动总结客户对话并生成推荐回复，提升客服处理效率。

教育背景
华东理工大学 | 信息管理与信息系统 | 本科 | 2017 - 2021`;

const SAMPLE_JD = `岗位名称：AI 产品经理（SaaS / 增长方向）
岗位职责：
1. 负责公司核心 SaaS 产品的 AI 工作流与智能体（Agent）功能规划，输出高质量 PRD 与原型设计；
2. 深入分析用户转化漏斗与留存数据，通过 SQL、A/B测试持续驱动商业化转化率提升；
3. 主导跨部门协作（算法、研发、运营、客户成功），推动产品从需求到上线闭环并持续复盘迭代；
4. 关注大模型 Prompt 优化与自动化提效场景，沉淀标准化 SOP。

任职要求：
1. 3年以上互联网或 ToB SaaS 产品经验，有 AI / 大模型 / Agent 相关落地经验优先；
2. 具备扎实的数据分析能力（熟练使用 SQL、A/B测试），对数据敏感，结果导向；
3. 出色的跨部门沟通协调与项目管理能力，有量化业务成果案例。`;

const PROVIDER_PRESETS = {
  deepseek: { baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  moonshot: { baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
  dashscope: { baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  zhipu: { baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
  openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  ollama: { baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b' },
  custom: { baseUrl: '', model: '' }
};

const state = {
  analysis: null,
  editingId: null,
  apiConfig: loadApiConfig(),
  saveTimer: null
};

const $ = (id) => document.getElementById(id);

function loadApiConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem('resucraft_api_config') || '{}');
    return {
      mode: saved.mode || 'demo',
      preset: saved.preset || 'deepseek',
      baseUrl: saved.baseUrl || PROVIDER_PRESETS.deepseek.baseUrl,
      model: saved.model || PROVIDER_PRESETS.deepseek.model,
      apiKey: saved.apiKey || ''
    };
  } catch (_) {
    return {
      mode: 'demo',
      preset: 'deepseek',
      baseUrl: PROVIDER_PRESETS.deepseek.baseUrl,
      model: PROVIDER_PRESETS.deepseek.model,
      apiKey: ''
    };
  }
}

function saveApiConfig(cfg) {
  state.apiConfig = cfg;
  localStorage.setItem('resucraft_api_config', JSON.stringify(cfg));
  updateModeBadge();
}

function updateModeBadge() {
  const pill = $('btnModeStatus');
  const txt = $('modeStatusText');
  if (state.apiConfig.mode === 'live' && state.apiConfig.apiKey) {
    pill.classList.add('live');
    txt.textContent = `AI 已连接 (${state.apiConfig.model || 'Live'})`;
  } else {
    pill.classList.remove('live');
    txt.textContent = '演示模式（免 Key）';
  }
}

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 轻量前端解析（当还未点分析时，右侧也能实时预览）
function quickParseText(raw) {
  const lines = (raw || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const res = { name: '你的姓名', contact: '电话 | 邮箱 | 城市', summary: '', skills: [], experiences: [], projects: [], education: [] };
  if (!lines.length) return res;
  let i = 0;
  res.name = lines[0].replace(/^#+\s*/, '');
  i = 1;
  if (lines[i] && (lines[i].includes('@') || lines[i].includes('|') || /\d{7,}/.test(lines[i]))) {
    res.contact = lines[i];
    i++;
  }
  let sec = 'summary';
  let curItem = null;
  const flush = () => {
    if (!curItem) return;
    if (sec === 'experiences') res.experiences.push(curItem);
    else if (sec === 'projects') res.projects.push(curItem);
    curItem = null;
  };
  for (; i < lines.length; i++) {
    const l = lines[i];
    const h = l.replace(/^#+\s*/, '').replace(/[：:]/g, '').trim();
    if (/^(个人简介|自我评价|个人总结|Summary)$/i.test(h)) { flush(); sec = 'summary'; continue; }
    if (/^(专业技能|核心技能|技能|Skills?)$/i.test(h)) { flush(); sec = 'skills'; continue; }
    if (/^(工作经历|工作经验|实习经历|Experience)$/i.test(h)) { flush(); sec = 'experiences'; continue; }
    if (/^(项目经历|项目经验|核心项目|Projects?)$/i.test(h)) { flush(); sec = 'projects'; continue; }
    if (/^(教育背景|教育经历|学历|Education)$/i.test(h)) { flush(); sec = 'education'; continue; }
    const isBullet = /^[-*•·]\s*/.test(l) || /^\d+[.、]\s*/.test(l);
    const clean = l.replace(/^([-*•·]|\d+[.、])\s*/, '').trim();
    if (sec === 'summary') res.summary = res.summary ? `${res.summary} ${clean}` : clean;
    else if (sec === 'skills') res.skills.push(...clean.split(/[,，、;；|]/).map(s => s.trim()).filter(Boolean));
    else if (sec === 'education') res.education.push(clean);
    else {
      if (!isBullet && (clean.includes('|') || clean.length < 45)) {
        flush();
        curItem = { title: clean, bullets: [] };
      } else {
        if (!curItem) curItem = { title: sec === 'experiences' ? '工作经历' : '项目经历', bullets: [] };
        curItem.bullets.push(clean);
      }
    }
  }
  flush();
  return res;
}

function buildEffectiveResumeStruct() {
  const base = state.analysis?.baseResume
    ? JSON.parse(JSON.stringify(state.analysis.baseResume))
    : quickParseText($('masterResumeInput').value);

  const highlights = new Set();
  if (!state.analysis || !Array.isArray(state.analysis.suggestions)) {
    return { struct: base, highlights };
  }

  for (const sug of state.analysis.suggestions) {
    if (sug.status !== 'accepted') continue;
    const newText = sug.suggestedText;
    const orig = sug.originalText;
    highlights.add(newText);

    if (sug.section === '自我评价') {
      base.summary = newText;
    } else if (sug.section === '专业技能') {
      base.skills = [newText];
    } else if (sug.section === '工作经历') {
      let replaced = false;
      for (const exp of (base.experiences || [])) {
        const idx = exp.bullets.findIndex(b => b === orig || b.includes(orig) || orig.includes(b));
        if (idx !== -1) {
          exp.bullets[idx] = newText;
          replaced = true;
          break;
        }
      }
      if (!replaced && base.experiences?.[0]) {
        base.experiences[0].bullets.push(newText);
      }
    } else if (sug.section === '项目经历') {
      let replaced = false;
      for (const proj of (base.projects || [])) {
        const idx = proj.bullets.findIndex(b => b === orig || b.includes(orig) || orig.includes(b));
        if (idx !== -1) {
          proj.bullets[idx] = newText;
          replaced = true;
          break;
        }
      }
      if (!replaced && base.projects?.[0]) {
        base.projects[0].bullets.push(newText);
      }
    }
  }
  return { struct: base, highlights };
}

function renderResumePreview() {
  const { struct, highlights } = buildEffectiveResumeStruct();
  const paper = $('resumePaper');

  const hl = (text) => highlights.has(text)
    ? `<span class="rp-highlight">${escapeHtml(text)}</span>`
    : escapeHtml(text);

  let html = `
    <div class="rp-header">
      <h1 class="rp-name">${escapeHtml(struct.name || '你的姓名')}</h1>
      ${struct.contact ? `<p class="rp-contact">${escapeHtml(struct.contact)}</p>` : ''}
    </div>
  `;

  if (struct.summary) {
    html += `
      <div class="rp-section">
        <h2 class="rp-section-title">个人简介</h2>
        <p class="rp-summary">${hl(struct.summary)}</p>
      </div>
    `;
  }

  if (struct.skills && struct.skills.length) {
    const skillText = struct.skills.length === 1 ? struct.skills[0] : struct.skills.join(' · ');
    html += `
      <div class="rp-section">
        <h2 class="rp-section-title">专业技能</h2>
        <p class="rp-skills">${hl(skillText)}</p>
      </div>
    `;
  }

  if (struct.experiences && struct.experiences.length) {
    html += `<div class="rp-section"><h2 class="rp-section-title">工作经历</h2>`;
    for (const exp of struct.experiences) {
      html += `<div class="rp-item"><div class="rp-item-title">${escapeHtml(exp.title)}</div><ul class="rp-bullets">`;
      for (const b of (exp.bullets || [])) {
        html += `<li>${hl(b)}</li>`;
      }
      html += `</ul></div>`;
    }
    html += `</div>`;
  }

  if (struct.projects && struct.projects.length) {
    html += `<div class="rp-section"><h2 class="rp-section-title">项目经历</h2>`;
    for (const proj of struct.projects) {
      html += `<div class="rp-item"><div class="rp-item-title">${escapeHtml(proj.title)}</div><ul class="rp-bullets">`;
      for (const b of (proj.bullets || [])) {
        html += `<li>${hl(b)}</li>`;
      }
      html += `</ul></div>`;
    }
    html += `</div>`;
  }

  if (struct.education && struct.education.length) {
    html += `<div class="rp-section"><h2 class="rp-section-title">教育背景</h2><ul class="rp-bullets">`;
    for (const edu of struct.education) {
      html += `<li>${escapeHtml(edu)}</li>`;
    }
    html += `</ul></div>`;
  }

  paper.innerHTML = html;
}

function resumeStructToMarkdown(struct) {
  const lines = [`# ${struct.name || '姓名'}`];
  if (struct.contact) lines.push(struct.contact);
  lines.push('');
  if (struct.summary) {
    lines.push('## 个人简介', struct.summary, '');
  }
  if (struct.skills?.length) {
    lines.push('## 专业技能', struct.skills.join(' · '), '');
  }
  if (struct.experiences?.length) {
    lines.push('## 工作经历');
    for (const e of struct.experiences) {
      lines.push(`### ${e.title}`);
      (e.bullets || []).forEach(b => lines.push(`- ${b}`));
      lines.push('');
    }
  }
  if (struct.projects?.length) {
    lines.push('## 项目经历');
    for (const p of struct.projects) {
      lines.push(`### ${p.title}`);
      (p.bullets || []).forEach(b => lines.push(`- ${b}`));
      lines.push('');
    }
  }
  if (struct.education?.length) {
    lines.push('## 教育背景');
    struct.education.forEach(ed => lines.push(`- ${ed}`));
  }
  return lines.join('\n');
}

function renderAnalysisResult() {
  const data = state.analysis;
  if (!data) return;

  $('reviewEmpty').classList.add('hidden');
  $('reviewLoading').classList.add('hidden');
  $('reviewContent').classList.remove('hidden');
  $('bulkActions').classList.remove('hidden');

  $('scoreValue').textContent = `${data.matchScore ?? 0}`;
  $('diagSummary').textContent = data.summary || '';
  $('analysisModeBadge').textContent = data.mode === 'live' ? 'AI 深度分析' : '演示模式（本地规则）';

  const renderPills = (id, items, cls, emptyText) => {
    const el = $(id);
    if (!items || !items.length) {
      el.innerHTML = `<span style="color:#94a3b8;font-size:11.5px;">${emptyText}</span>`;
      return;
    }
    el.innerHTML = items.map(t => `<span class="kw-pill ${cls}">${escapeHtml(t)}</span>`).join('');
  };

  renderPills('kwMatched', data.keywords?.matched, 'kw-matched', '暂未检测到直接命中词');
  renderPills('kwAlign', data.keywords?.toAlign, 'kw-align', '无明显对齐盲区');
  renderPills('kwMissing', data.keywords?.missing, 'kw-missing', '无明显硬性缺口');

  // Follow-up questions
  const fqs = data.followUpQuestions || [];
  if (fqs.length > 0) {
    $('followUpSection').classList.remove('hidden');
    $('followUpList').innerHTML = fqs.map(fq => `
      <div class="followup-item">
        <p class="followup-q">📌 ${escapeHtml(fq.targetTitle)}：${escapeHtml(fq.question)}</p>
        <div class="followup-input-row">
          <input type="text" id="fqInput-${fq.id}" placeholder="${escapeHtml(fq.placeholder || '输入真实数字或成果')}" />
          <button class="btn btn-xs btn-primary" type="button" onclick="applyFollowUp('${fq.id}', '${fq.suggestionId}')">融合进简历</button>
        </div>
      </div>
    `).join('');
  } else {
    $('followUpSection').classList.add('hidden');
  }

  renderDiffList();
  renderResumePreview();
}

function renderDiffList() {
  const suggestions = state.analysis?.suggestions || [];
  const statusMap = {
    pending: '待决定',
    accepted: '已采纳',
    reverted: '保留原句'
  };

  $('diffList').innerHTML = suggestions.map(s => {
    const isEditing = state.editingId === s.id;
    return `
      <div class="diff-card ${s.status}">
        <div class="diff-head">
          <div class="diff-meta">
            <span class="diff-section-tag">${escapeHtml(s.section)}</span>
            <span class="diff-item-title">${escapeHtml(s.itemTitle)}</span>
          </div>
          <span class="diff-status-badge ${s.status}">${statusMap[s.status] || '待决定'}</span>
        </div>

        <div class="diff-box diff-old">
          <span class="diff-prefix">- 原句：</span>${escapeHtml(s.originalText)}
        </div>

        ${isEditing ? `
          <textarea id="editBox-${s.id}" class="diff-edit-area" rows="3">${escapeHtml(s.suggestedText)}</textarea>
          <div class="diff-btn-group" style="margin-bottom:8px;">
            <button class="btn btn-xs btn-emerald" type="button" onclick="saveManualEdit('${s.id}')">保存并采纳</button>
            <button class="btn btn-xs btn-secondary" type="button" onclick="cancelManualEdit()">取消</button>
          </div>
        ` : `
          <div class="diff-box diff-new">
            <span class="diff-prefix">+ 建议：</span>${escapeHtml(s.suggestedText)}
          </div>
        `}

        <div class="diff-notes">
          <span><b>修改理由：</b>${escapeHtml(s.reason || '')}</span>
          ${s.interviewTip ? `<span><b>💡 面试防穿帮：</b>${escapeHtml(s.interviewTip)}</span>` : ''}
        </div>

        <div class="diff-actions">
          <div class="diff-btn-group">
            <button class="btn btn-xs ${s.status === 'accepted' ? 'btn-emerald' : 'btn-secondary'}" type="button" onclick="setSuggestionStatus('${s.id}', 'accepted')">✓ 采纳</button>
            <button class="btn btn-xs ${s.status === 'reverted' ? 'btn-primary' : 'btn-secondary'}" type="button" onclick="setSuggestionStatus('${s.id}', 'reverted')">↩ 还原</button>
            <button class="btn btn-xs btn-secondary" type="button" onclick="startManualEdit('${s.id}')">✎ 手动改</button>
          </div>
          <div class="diff-btn-group">
            <button class="chip-btn" type="button" onclick="refineOne('${s.id}', 'shorter')">再精简</button>
            <button class="chip-btn" type="button" onclick="refineOne('${s.id}', 'quantify')">突出结果</button>
            <button class="chip-btn" type="button" onclick="refineOne('${s.id}', 'jd_fit')">更贴合JD</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

window.setSuggestionStatus = (id, status) => {
  const sug = state.analysis?.suggestions?.find(s => s.id === id);
  if (!sug) return;
  sug.status = status;
  renderDiffList();
  renderResumePreview();
};

window.startManualEdit = (id) => {
  state.editingId = id;
  renderDiffList();
};

window.cancelManualEdit = () => {
  state.editingId = null;
  renderDiffList();
};

window.saveManualEdit = (id) => {
  const sug = state.analysis?.suggestions?.find(s => s.id === id);
  const box = $(`editBox-${id}`);
  if (!sug || !box) return;
  sug.suggestedText = box.value.trim() || sug.suggestedText;
  sug.status = 'accepted';
  state.editingId = null;
  renderDiffList();
  renderResumePreview();
  showToast('已更新并采纳该条修改');
};

window.applyFollowUp = async (fqId, sugId) => {
  const input = $(`fqInput-${fqId}`);
  const answer = input?.value?.trim();
  if (!answer) {
    showToast('请先输入真实的数据或补充事实');
    return;
  }
  const sug = state.analysis?.suggestions?.find(s => s.id === sugId);
  if (!sug) return;

  try {
    showToast('正在融合真实数据重写...');
    const res = await fetch('/api/refine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        suggestion: sug,
        userAnswer: answer,
        jdText: $('jdInput').value,
        apiConfig: state.apiConfig
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '融合失败');
    sug.suggestedText = data.suggestedText;
    sug.status = 'accepted';
    renderDiffList();
    renderResumePreview();
    showToast('已将真实数据融合并采纳到右侧简历！');
  } catch (err) {
    showToast(err.message);
  }
};

window.refineOne = async (id, instruction) => {
  const sug = state.analysis?.suggestions?.find(s => s.id === id);
  if (!sug) return;
  try {
    showToast('正在微调该条表述...');
    const res = await fetch('/api/refine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        suggestion: sug,
        instruction,
        jdText: $('jdInput').value,
        apiConfig: state.apiConfig
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '微调失败');
    sug.suggestedText = data.suggestedText;
    sug.status = 'accepted';
    renderDiffList();
    renderResumePreview();
    showToast('微调完成');
  } catch (err) {
    showToast(err.message);
  }
};

// 初始化事件绑定
function initEvents() {
  // Tabs
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      $(btn.dataset.tab === 'resume' ? 'tabResume' : 'tabJd').classList.add('active');
    });
  });

  // 母版简历自动保存到后端 + 实时预览
  $('masterResumeInput').addEventListener('input', () => {
    if (!state.analysis) renderResumePreview();
    $('saveIndicator').textContent = '正在保存…';
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(async () => {
      try {
        await fetch('/api/master', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rawText: $('masterResumeInput').value })
        });
        $('saveIndicator').textContent = '已本地自动保存';
      } catch (_) {
        $('saveIndicator').textContent = '保存失败';
      }
    }, 500);
  });

  // 载入示例
  $('btnLoadSampleResume').addEventListener('click', () => {
    $('masterResumeInput').value = SAMPLE_RESUME;
    $('masterResumeInput').dispatchEvent(new Event('input'));
    showToast('已载入示例母版简历，可切换到「2. 目标岗位 JD」');
  });

  $('btnLoadSampleJd').addEventListener('click', () => {
    $('companyInput').value = '星途智能科技';
    $('roleInput').value = 'AI 产品经理（SaaS 方向）';
    $('jdInput').value = SAMPLE_JD;
    showToast('已载入示例 JD');
  });

  // 文件拖拽 & 上传
  const handleFile = async (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result.split(',')[1] || '';
      try {
        const res = await fetch('/api/parse-file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name, contentBase64: base64 })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '文件解析失败');
        $('masterResumeInput').value = data.text;
        $('masterResumeInput').dispatchEvent(new Event('input'));
        showToast(`已成功导入：${file.name}`);
      } catch (err) {
        showToast(err.message);
      }
    };
    reader.readAsDataURL(file);
  };

  $('fileInput').addEventListener('change', (e) => handleFile(e.target.files[0]));
  const dropZone = $('dropZone');
  dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    handleFile(e.dataTransfer.files[0]);
  });

  // 开始诊断分析
  $('btnAnalyze').addEventListener('click', async () => {
    const masterResumeText = $('masterResumeInput').value.trim();
    const jdText = $('jdInput').value.trim();
    if (!masterResumeText) {
      showToast('请先输入或上传母版简历');
      return;
    }
    if (!jdText) {
      document.querySelector('.tab[data-tab="jd"]').click();
      showToast('请先粘贴目标岗位 JD');
      return;
    }

    $('btnAnalyze').disabled = true;
    $('reviewEmpty').classList.add('hidden');
    $('reviewContent').classList.add('hidden');
    $('reviewLoading').classList.remove('hidden');

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          masterResumeText,
          jdText,
          targetFocus: $('focusSelect').value,
          apiConfig: state.apiConfig
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '分析失败');
      state.analysis = data.result;
      renderAnalysisResult();
      showToast('诊断完成！请在中间栏逐条审阅红绿对比');
    } catch (err) {
      $('reviewLoading').classList.add('hidden');
      $('reviewEmpty').classList.remove('hidden');
      showToast(`出错：${err.message}`);
    } finally {
      $('btnAnalyze').disabled = false;
    }
  });

  // 全部采纳 / 全部还原
  $('btnAcceptAll').addEventListener('click', () => {
    state.analysis?.suggestions?.forEach(s => { s.status = 'accepted'; });
    renderDiffList();
    renderResumePreview();
    showToast('已全部采纳建议改写');
  });

  $('btnRevertAll').addEventListener('click', () => {
    state.analysis?.suggestions?.forEach(s => { s.status = 'reverted'; });
    renderDiffList();
    renderResumePreview();
    showToast('已全部还原为原始表述');
  });

  // 排版控制
  $('densitySelect').addEventListener('change', (e) => {
    const paper = $('resumePaper');
    paper.classList.remove('density-compact', 'density-normal', 'density-relaxed');
    paper.classList.add(`density-${e.target.value}`);
  });

  $('themeSelect').addEventListener('change', (e) => {
    const paper = $('resumePaper');
    paper.classList.remove('theme-slate', 'theme-navy', 'theme-indigo');
    paper.classList.add(`theme-${e.target.value}`);
  });

  // 导出 PDF / MD / 存档
  $('btnExportPdf').addEventListener('click', () => {
    window.print();
  });

  $('btnExportMd').addEventListener('click', () => {
    const { struct } = buildEffectiveResumeStruct();
    const md = resumeStructToMarkdown(struct);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    const company = $('companyInput').value.trim() || '定制简历';
    a.href = URL.createObjectURL(blob);
    a.download = `${struct.name || '简历'}_${company}.md`;
    a.click();
    showToast('已下载 Markdown 格式简历');
  });

  $('btnSaveVersion').addEventListener('click', saveCurrentVersion);

  // Modals
  const openModal = (id) => $(id).classList.remove('hidden');
  const closeModal = (id) => $(id).classList.add('hidden');

  document.querySelectorAll('[data-close]').forEach(el => {
    el.addEventListener('click', () => closeModal(el.dataset.close));
  });

  $('btnOpenSettings').addEventListener('click', () => {
    syncSettingsModalFromState();
    openModal('settingsModal');
  });
  $('btnModeStatus').addEventListener('click', () => {
    syncSettingsModalFromState();
    openModal('settingsModal');
  });
  $('btnOpenGuide').addEventListener('click', () => openModal('guideModal'));
  $('btnOpenHistory').addEventListener('click', async () => {
    await refreshHistoryList();
    openModal('historyModal');
  });

  // 模型设置表单联动
  document.querySelectorAll('input[name="engineMode"]').forEach(r => {
    r.addEventListener('change', () => {
      const isLive = document.querySelector('input[name="engineMode"]:checked').value === 'live';
      $('liveConfigFields').classList.toggle('disabled', !isLive);
    });
  });

  $('providerPreset').addEventListener('change', (e) => {
    const p = PROVIDER_PRESETS[e.target.value];
    if (p && e.target.value !== 'custom') {
      $('apiBaseUrl').value = p.baseUrl;
      $('apiModel').value = p.model;
    }
  });

  $('btnTestConn').addEventListener('click', async () => {
    $('testConnStatus').textContent = '正在测试连接…';
    try {
      const res = await fetch('/api/test-llm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseUrl: $('apiBaseUrl').value.trim(),
          model: $('apiModel').value.trim(),
          apiKey: $('apiKeyInput').value.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '连接失败');
      $('testConnStatus').textContent = `✅ 连接成功：${data.reply}`;
    } catch (err) {
      $('testConnStatus').textContent = `❌ ${err.message}`;
    }
  });

  $('btnSaveSettings').addEventListener('click', () => {
    const mode = document.querySelector('input[name="engineMode"]:checked').value;
    saveApiConfig({
      mode,
      preset: $('providerPreset').value,
      baseUrl: $('apiBaseUrl').value.trim(),
      model: $('apiModel').value.trim(),
      apiKey: $('apiKeyInput').value.trim()
    });
    closeModal('settingsModal');
    showToast(mode === 'live' ? '已切换到真实 AI 模型引擎' : '已切换到演示模式');
  });
}

function syncSettingsModalFromState() {
  const cfg = state.apiConfig;
  document.querySelectorAll('input[name="engineMode"]').forEach(r => {
    r.checked = r.value === cfg.mode;
  });
  $('liveConfigFields').classList.toggle('disabled', cfg.mode !== 'live');
  $('providerPreset').value = cfg.preset || 'deepseek';
  $('apiBaseUrl').value = cfg.baseUrl || '';
  $('apiModel').value = cfg.model || '';
  $('apiKeyInput').value = cfg.apiKey || '';
  $('testConnStatus').textContent = '';
}

async function saveCurrentVersion() {
  const { struct } = buildEffectiveResumeStruct();
  const md = resumeStructToMarkdown(struct);
  try {
    const res = await fetch('/api/versions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company: $('companyInput').value.trim() || '未命名公司',
        role: $('roleInput').value.trim() || '目标岗位',
        matchScore: state.analysis?.matchScore || 0,
        jdText: $('jdInput').value,
        resumeStruct: struct,
        markdown: md
      })
    });
    if (!res.ok) throw new Error('存档失败');
    await refreshHistoryCount();
    showToast('已保存到本地投递档案！');
  } catch (err) {
    showToast(err.message);
  }
}

async function refreshHistoryCount() {
  try {
    const res = await fetch('/api/versions');
    const data = await res.json();
    $('historyCount').textContent = (data.versions || []).length;
  } catch (_) {}
}

async function refreshHistoryList() {
  try {
    const res = await fetch('/api/versions');
    const data = await res.json();
    const versions = data.versions || [];
    $('historyCount').textContent = versions.length;

    if (!versions.length) {
      $('historyList').innerHTML = '<p style="color:#64748b;text-align:center;padding:24px;">还没有保存的投递版本。定制完简历后点击右上角「💾 存档」即可记录。</p>';
      return;
    }

    window._cachedVersions = versions;
    $('historyList').innerHTML = versions.map(v => `
      <div class="history-item">
        <div class="history-info">
          <h4>${escapeHtml(v.company)} · ${escapeHtml(v.role)}</h4>
          <p>保存时间：${new Date(v.createdAt).toLocaleString()} | 匹配度：${v.matchScore || '--'}%</p>
        </div>
        <div class="diff-btn-group">
          <button class="btn btn-xs btn-secondary" type="button" onclick="restoreVersion('${v.id}')">恢复到预览</button>
          <button class="btn btn-xs btn-ghost" type="button" onclick="deleteVersion('${v.id}')" style="color:#dc2626;">删除</button>
        </div>
      </div>
    `).join('');
  } catch (_) {}
}

window.restoreVersion = (id) => {
  const v = (window._cachedVersions || []).find(x => x.id === id);
  if (!v) return;
  $('companyInput').value = v.company || '';
  $('roleInput').value = v.role || '';
  if (v.jdText) $('jdInput').value = v.jdText;
  if (v.resumeStruct) {
    state.analysis = {
      mode: 'restored',
      matchScore: v.matchScore || 0,
      summary: `已从投递档案恢复「${v.company} - ${v.role}」的定制版本。`,
      keywords: { matched: [], toAlign: [], missing: [] },
      followUpQuestions: [],
      suggestions: [],
      baseResume: v.resumeStruct
    };
    renderAnalysisResult();
  }
  $('historyModal').classList.add('hidden');
  showToast('已恢复该投递版本到右侧预览');
};

window.deleteVersion = async (id) => {
  await fetch(`/api/versions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  await refreshHistoryList();
  showToast('已删除该存档');
};

async function bootstrap() {
  updateModeBadge();
  initEvents();
  try {
    const res = await fetch('/api/master');
    const data = await res.json();
    if (data.rawText) {
      $('masterResumeInput').value = data.rawText;
    }
  } catch (_) {}
  await refreshHistoryCount();
  renderResumePreview();
}

bootstrap();
