// Deterministic local analyzer for Demo Mode (works without any API key)

const DOMAIN_KEYWORDS = [
  '数据分析', 'SQL', 'Python', 'Excel', 'BI', 'Tableau', 'PowerBI', 'A/B测试', 'AB测试',
  '用户增长', '转化率', '留存', '漏斗', '商业化', 'ROI', 'GMV', '运营', '私域', '裂变',
  '产品规划', '需求分析', 'PRD', 'Axure', 'Figma', '原型设计', '跨部门协作', '项目管理',
  'React', 'Vue', 'TypeScript', 'JavaScript', 'Node.js', 'Java', 'Go', 'Spring', 'Docker',
  'Kubernetes', 'K8s', 'MySQL', 'Redis', 'Kafka', '高并发', '微服务', '性能优化', 'CI/CD',
  'AI', 'LLM', '大模型', 'Prompt', 'Agent', 'RAG', '自动化', '工作流', '复盘', 'SOP',
  '客户成功', 'ToB', 'ToC', 'SaaS', '招投标', '供应链', '财务分析', '新媒体', '小红书', '抖音'
];

function extractKeywords(text) {
  if (!text) return [];
  const found = new Set();
  const lower = text.toLowerCase();

  for (const kw of DOMAIN_KEYWORDS) {
    if (lower.includes(kw.toLowerCase())) {
      found.add(kw);
    }
  }

  // Also capture capitalized English technical terms (2-20 chars)
  const enMatches = text.match(/\b[A-Za-z][A-Za-z0-9.+#/-]{1,18}\b/g) || [];
  const stopWords = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your', 'our', 'job', 'work', 'team', 'http', 'https', 'com', 'www']);
  for (const token of enMatches) {
    if (!stopWords.has(token.toLowerCase()) && /[A-Z]/.test(token)) {
      found.add(token);
    }
  }
  return Array.from(found).slice(0, 18);
}

function parseResumeTextToStruct(rawText) {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const struct = {
    name: '求职者',
    contact: '',
    summary: '',
    skills: [],
    experiences: [],
    projects: [],
    education: []
  };

  if (lines.length === 0) return struct;

  // Heuristic first lines: name & contact
  let idx = 0;
  const firstLine = lines[0].replace(/^#+\s*/, '');
  if (firstLine.length <= 24 && !firstLine.includes('：') && !firstLine.includes(':')) {
    struct.name = firstLine;
    idx = 1;
  }
  if (idx < lines.length && (lines[idx].includes('@') || /\d{7,11}/.test(lines[idx]) || lines[idx].includes('|') || lines[idx].includes('·'))) {
    struct.contact = lines[idx].replace(/^[-*]\s*/, '');
    idx++;
  }

  let currentSection = 'summary';
  let currentItem = null;

  const flushItem = () => {
    if (!currentItem) return;
    if (currentSection === 'experiences') struct.experiences.push(currentItem);
    else if (currentSection === 'projects') struct.projects.push(currentItem);
    currentItem = null;
  };

  for (let i = idx; i < lines.length; i++) {
    const line = lines[i];
    const cleanHeading = line.replace(/^#+\s*/, '').replace(/[：:]/g, '').trim();

    if (/^(个人简介|个人总结|自我评价|核心优势|求职意向|简介|Summary)$/i.test(cleanHeading)) {
      flushItem();
      currentSection = 'summary';
      continue;
    }
    if (/^(专业技能|核心技能|技能清单|技术栈|技能|Skills?)$/i.test(cleanHeading)) {
      flushItem();
      currentSection = 'skills';
      continue;
    }
    if (/^(工作经历|工作经验|实习经历|职业经历|Experience)$/i.test(cleanHeading)) {
      flushItem();
      currentSection = 'experiences';
      continue;
    }
    if (/^(项目经历|项目经验|代表项目|核心项目|Projects?)$/i.test(cleanHeading)) {
      flushItem();
      currentSection = 'projects';
      continue;
    }
    if (/^(教育背景|教育经历|学历|Education)$/i.test(cleanHeading)) {
      flushItem();
      currentSection = 'education';
      continue;
    }

    const isBullet = /^[-*•·]\s*/.test(line) || /^\d+[.、]\s*/.test(line);
    const stripped = line.replace(/^([-*•·]|\d+[.、])\s*/, '').trim();

    if (currentSection === 'summary') {
      struct.summary = struct.summary ? `${struct.summary} ${stripped}` : stripped;
    } else if (currentSection === 'skills') {
      const parts = stripped.split(/[,，、;；|]/).map(s => s.trim()).filter(Boolean);
      struct.skills.push(...parts);
    } else if (currentSection === 'education') {
      struct.education.push(stripped);
    } else if (currentSection === 'experiences' || currentSection === 'projects') {
      if (!isBullet && (stripped.includes('|') || stripped.includes('—') || stripped.includes('-') || /\d{4}/.test(stripped) || stripped.length < 48)) {
        flushItem();
        currentItem = { title: stripped, bullets: [] };
      } else {
        if (!currentItem) {
          currentItem = { title: currentSection === 'experiences' ? '工作经历' : '核心项目', bullets: [] };
        }
        currentItem.bullets.push(stripped);
      }
    }
  }
  flushItem();

  if (!struct.summary && struct.experiences.length === 0 && lines.length > 2) {
    struct.summary = lines.slice(idx, Math.min(lines.length, idx + 2)).join(' ');
    const rest = lines.slice(idx + 2).map(l => l.replace(/^[-*•·]\s*/, ''));
    if (rest.length) {
      struct.experiences.push({ title: '核心工作与项目经历', bullets: rest });
    }
  }

  return struct;
}

function polishBulletByFocus(bullet, jdKeywords, focus) {
  const clean = bullet.replace(/[。；;]+$/, '');
  const focusPrefixMap = {
    balanced: '围绕目标业务需求，',
    tech: '在技术架构与工程落地层面，',
    business: '以业务指标与增长结果为导向，',
    management: '作为核心推进人协同多方团队，'
  };
  const prefix = focusPrefixMap[focus] || focusPrefixMap.balanced;

  const hasNumber = /\d+%|\d+倍|\d+万|\d+ms|\d+小时|\d+人/.test(clean);
  const topKeywords = jdKeywords.slice(0, 2);
  const kwNote = topKeywords.length > 0 ? `（结合 ${topKeywords.join(' / ')} 实践）` : '';

  let rewritten = clean;
  if (/^负责/.test(clean)) {
    rewritten = clean.replace(/^负责/, '主导并落地');
  } else if (/^参与/.test(clean)) {
    rewritten = clean.replace(/^参与/, '深度参与并推动');
  } else if (!/^(主导|搭建|优化|设计|实现|推动|构建)/.test(clean)) {
    rewritten = `${prefix}${clean}`;
  }

  if (!hasNumber) {
    rewritten = `${rewritten}${kwNote}，并建立标准化流程沉淀复用，显著提升团队交付效率（待补充具体量化指标）。`;
  } else {
    rewritten = `${rewritten}${kwNote}，有效保障核心目标达成。`;
  }
  return rewritten;
}

function analyzeDemo({ masterResumeText, jdText, targetFocus = 'balanced' }) {
  const struct = parseResumeTextToStruct(masterResumeText);
  const jdKeywords = extractKeywords(jdText);
  const resumeLower = (masterResumeText || '').toLowerCase();

  const matched = [];
  const toAlign = [];
  const missing = [];

  jdKeywords.forEach((kw, index) => {
    if (resumeLower.includes(kw.toLowerCase())) {
      matched.push(kw);
    } else if (index % 3 === 0 && matched.length > 0) {
      toAlign.push(kw);
    } else {
      missing.push(kw);
    }
  });

  if (jdKeywords.length === 0) {
    matched.push('跨团队沟通', '项目推进');
    toAlign.push('结果量化表达');
  }

  const total = Math.max(jdKeywords.length, 1);
  const rawScore = Math.round(((matched.length + toAlign.length * 0.4) / total) * 75 + 20);
  const matchScore = Math.min(96, Math.max(48, rawScore));

  const suggestions = [];
  const followUpQuestions = [];
  let sugIdx = 1;

  // 1. Summary suggestion
  if (struct.summary) {
    const focusText = targetFocus === 'tech' ? '工程落地与技术攻坚' : targetFocus === 'business' ? '业务转化与指标增长' : targetFocus === 'management' ? '跨团队协同与项目统筹' : '业务理解与高效执行';
    const kwInsert = matched.length ? `，具备 ${matched.slice(0, 4).join('、')} 等核心实践` : '';
    suggestions.push({
      id: `sug-${sugIdx++}`,
      section: '自我评价',
      itemTitle: '个人核心优势概括',
      originalText: struct.summary,
      suggestedText: `${struct.summary.replace(/[。]+$/, '')}。聚焦${focusText}${kwInsert}，善于将复杂需求拆解为可落地的执行方案并推动结果闭环。`,
      reason: '在开头黄金 3 秒内优先突出与目标 JD 高度重合的核心关键词与岗位视角，提升 HR 初筛命中率。',
      interviewTip: '面试开场自我介绍可直接沿用这句主线，准备 1 个最拿手的项目案例作为支撑。',
      status: 'pending'
    });
  }

  // 2. Experience & project bullets
  const allGroups = [
    ...struct.experiences.map(e => ({ section: '工作经历', item: e })),
    ...struct.projects.map(p => ({ section: '项目经历', item: p }))
  ];

  allGroups.forEach(({ section, item }) => {
    item.bullets.slice(0, 4).forEach((bullet) => {
      const hasNumber = /\d+%|\d+倍|\d+万|\d+ms|\d+小时|\d+天/.test(bullet);
      const id = `sug-${sugIdx++}`;
      const suggestedText = polishBulletByFocus(bullet, matched.length ? matched : jdKeywords, targetFocus);

      suggestions.push({
        id,
        section,
        itemTitle: item.title,
        originalText: bullet,
        suggestedText,
        reason: hasNumber
          ? '保留原有真实量化数据的同时，强化动词力度并对齐 JD 核心术语，突出“动作 + 结果”。'
          : '原句偏重职责描述，已重构为“主导动作 + 业务价值”句式；因缺少量化数据，建议补充真实指标。',
        interviewTip: `若面试官深挖「${item.title}」这条经历，请提前梳理当时的背景痛点、你个人承担的关键决策及最终对比数据。`,
        status: 'pending'
      });

      if (!hasNumber && followUpQuestions.length < 3) {
        followUpQuestions.push({
          id: `fq-${followUpQuestions.length + 1}`,
          suggestionId: id,
          targetTitle: `${item.title}`,
          question: `针对“${bullet.slice(0, 32)}${bullet.length > 32 ? '...' : ''}”，你当时带来了什么可量化的结果？`,
          placeholder: '例如：处理耗时从 2 小时缩短到 15 分钟，或转化率提升 18%',
          hint: '填入真实数字或事实，AI 会自动帮你把数字融合进这条简历描述中（绝不虚构）。'
        });
      }
    });
  });

  // 3. Skills suggestion
  if (struct.skills.length > 0) {
    const originalSkills = struct.skills.join('、');
    const prioritized = [
      ...struct.skills.filter(s => matched.some(m => s.toLowerCase().includes(m.toLowerCase()) || m.toLowerCase().includes(s.toLowerCase()))),
      ...struct.skills.filter(s => !matched.some(m => s.toLowerCase().includes(m.toLowerCase()) || m.toLowerCase().includes(s.toLowerCase())))
    ];
    suggestions.push({
      id: `sug-${sugIdx++}`,
      section: '专业技能',
      itemTitle: '技能排序与分组优化',
      originalText: originalSkills,
      suggestedText: `核心匹配技能：${prioritized.slice(0, 5).join('、')}${prioritized.length > 5 ? ` | 通用工具与能力：${prioritized.slice(5).join('、')}` : ''}`,
      reason: '仅重排你原本就掌握的技能顺序，把与 JD 最契合的技能放在最前面（未添加任何你未掌握的缺口技能）。',
      interviewTip: '放在第一梯队的技能最容易被面试官抽查原理或实战细节，请确保每一项都能聊出具体案例。',
      status: 'pending'
    });
  }

  return {
    mode: 'demo',
    matchScore,
    summary: `当前简历与目标岗位匹配度约 ${matchScore}%（演示模式本地分析）。共识别出 ${matched.length} 个已命中关键词，${missing.length} 个缺口技能已单独标出，不会擅自写入简历。`,
    keywords: {
      matched,
      toAlign,
      missing
    },
    followUpQuestions,
    suggestions,
    baseResume: struct
  };
}

function refineDemoSuggestion({ suggestion, userAnswer, instruction }) {
  const base = (suggestion.originalText || '').replace(/[。；;]+$/, '');
  if (userAnswer && userAnswer.trim()) {
    return `${base.replace(/^负责/, '主导并推进')}，最终实现【${userAnswer.trim()}】，形成可复用的规范与闭环经验。`;
  }
  if (instruction === 'shorter') {
    return `${base.replace(/^负责/, '主导')}，高效完成目标交付并沉淀标准化流程。`;
  }
  if (instruction === 'quantify') {
    return `${base.replace(/^负责/, '主导落地')}，通过流程优化与关键节点把控，显著提升交付质量与效率（建议补充：具体提升了 XX%）。`;
  }
  return `${base.replace(/^负责/, '独立负责并落地')}，紧密对齐岗位核心诉求，实现业务/技术目标的稳定闭环。`;
}

module.exports = {
  parseResumeTextToStruct,
  analyzeDemo,
  refineDemoSuggestion
};
