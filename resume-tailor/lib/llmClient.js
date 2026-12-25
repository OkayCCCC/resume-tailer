// OpenAI-compatible LLM client for live AI resume analysis & refinement

function buildApiUrl(baseUrl) {
  let clean = (baseUrl || 'https://api.deepseek.com/v1').trim().replace(/\/+$/, '');
  if (!clean.endsWith('/chat/completions')) {
    clean = `${clean}/chat/completions`;
  }
  return clean;
}

function extractJsonFromText(text) {
  if (!text) throw new Error('模型返回内容为空');
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text.trim();
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('模型未返回有效的 JSON 格式');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

async function callChatCompletion({ baseUrl, apiKey, model, messages, temperature = 0.3 }) {
  const url = buildApiUrl(baseUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model || 'deepseek-chat',
        messages,
        temperature
      }),
      signal: controller.signal
    });

    const rawBody = await res.text();
    if (!res.ok) {
      let msg = `API 请求失败 (${res.status})`;
      try {
        const errJson = JSON.parse(rawBody);
        msg = errJson.error?.message || errJson.message || msg;
      } catch (_) {}
      throw new Error(msg);
    }

    const data = JSON.parse(rawBody);
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('模型返回结构中缺少 choices[0].message.content');
    }
    return content;
  } finally {
    clearTimeout(timer);
  }
}

async function analyzeWithLLM({ masterResumeText, jdText, targetFocus, apiConfig }) {
  const focusLabel = {
    balanced: '综合平衡（兼顾业务价值与执行细节）',
    tech: '技术深度与工程架构',
    business: '业务结果、指标增长与商业价值',
    management: '项目管理、跨部门协作与统筹推进'
  }[targetFocus] || '综合平衡';

  const systemPrompt = `你是一位资深招聘专家兼职业简历顾问。你的任务是根据【目标岗位 JD】，帮求职者定向优化【全量母版简历】。

必须严格遵守以下铁律：
1. 【绝对真实红线】：绝对禁止编造任何原简历中不存在的公司、项目、时间、学历、技能或虚假数字！如果 JD 要求某项技能而原简历没有，只能放到 keywords.missing 里提醒用户，绝不能写入建议改写的简历内容中。
2. 【STAR 法则与关键词对齐】：仅对求职者本来就做过的经历，用更专业、更贴合 JD 的术语和“行动 + 结果”句式重新表达；若原句缺少量化数字，可在括号提示（待补充真实数据）并放入 followUpQuestions 中追问用户。
3. 【严格输出 JSON】：只输出一个合法 JSON 对象，不要附加额外解释文字。

JSON 结构必须如下：
{
  "matchScore": 0到100的整数,
  "summary": "2句话以内的整体诊断评价",
  "keywords": {
    "matched": ["简历中已命中的JD核心关键词"],
    "toAlign": ["简历做过相关事情但说法未对齐的关键词"],
    "missing": ["JD明确要求但原简历完全缺失的关键词（绝不编造）"]
  },
  "followUpQuestions": [
    {
      "id": "fq-1",
      "suggestionId": "对应的suggestions里的id",
      "targetTitle": "对应项目或工作标题",
      "question": "向用户追问缺失量化数据或细节的具体问题",
      "placeholder": "填写示例",
      "hint": "简短提示"
    }
  ],
  "suggestions": [
    {
      "id": "sug-1",
      "section": "自我评价 | 工作经历 | 项目经历 | 专业技能",
      "itemTitle": "所属公司/项目名称或模块标题",
      "originalText": "原简历中的对应原文（逐字摘录，便于前端做Diff对比）",
      "suggestedText": "优化后的新表述（绝不虚构事实）",
      "reason": "为什么这样改（对齐了JD哪一点）",
      "interviewTip": "如果面试官问到这句改写，建议怎么准备回答"
    }
  ],
  "baseResume": {
    "name": "姓名",
    "contact": "联系方式一行",
    "summary": "原自我评价",
    "skills": ["技能1", "技能2"],
    "experiences": [
      { "title": "公司 | 职位 | 时间", "bullets": ["原工作要点1", "原工作要点2"] }
    ],
    "projects": [
      { "title": "项目名称 | 角色 | 时间", "bullets": ["原项目要点1"] }
    ],
    "education": ["学校 | 专业 | 学历 | 时间"]
  }
}`;

  const userPrompt = `【优化侧重点】：${focusLabel}

【目标岗位 JD】：
${jdText}

【求职者全量母版简历】：
${masterResumeText}`;

  const content = await callChatCompletion({
    baseUrl: apiConfig.baseUrl,
    apiKey: apiConfig.apiKey,
    model: apiConfig.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: 0.25
  });

  const parsed = extractJsonFromText(content);
  parsed.mode = 'live';
  if (Array.isArray(parsed.suggestions)) {
    parsed.suggestions = parsed.suggestions.map((s, idx) => ({
      ...s,
      id: s.id || `sug-${idx + 1}`,
      status: 'pending'
    }));
  } else {
    parsed.suggestions = [];
  }
  parsed.followUpQuestions = Array.isArray(parsed.followUpQuestions) ? parsed.followUpQuestions : [];
  parsed.keywords = parsed.keywords || { matched: [], toAlign: [], missing: [] };
  return parsed;
}

async function refineWithLLM({ suggestion, userAnswer, instruction, jdText, apiConfig }) {
  const instructionMap = {
    shorter: '请在不丢失核心事实的前提下，精简到更干练的一句话（35字以内）。',
    quantify: '请按 STAR 结果导向重写；如果还没有具体数据，请保留（待补充真实数字）提示，绝不编造。',
    jd_fit: '请进一步贴合目标 JD 的语言风格与核心关键词，同时保持完全真实。'
  };

  const prompt = `你是一位严谨的简历顾问，绝不编造虚假事实。
【目标岗位 JD 摘要】：${(jdText || '').slice(0, 800)}
【简历原句】：${suggestion.originalText}
【当前改写】：${suggestion.suggestedText}
${userAnswer ? `【用户补充的真实数据/事实】：${userAnswer}` : ''}
${instruction ? `【用户微调要求】：${instructionMap[instruction] || instruction}` : ''}

请只输出优化后的这一条最终简历表述文本，不要加引号、序号或多余解释。`;

  const result = await callChatCompletion({
    baseUrl: apiConfig.baseUrl,
    apiKey: apiConfig.apiKey,
    model: apiConfig.model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.2
  });

  return result.trim().replace(/^["“]|["”]$/g, '');
}

async function testConnection(apiConfig) {
  const content = await callChatCompletion({
    baseUrl: apiConfig.baseUrl,
    apiKey: apiConfig.apiKey,
    model: apiConfig.model,
    messages: [{ role: 'user', content: '请只回复：连接成功' }],
    temperature: 0
  });
  return { ok: true, reply: content.trim() };
}

module.exports = {
  analyzeWithLLM,
  refineWithLLM,
  testConnection
};
