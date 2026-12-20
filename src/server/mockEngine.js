const clip = (text, length = 60) => {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  return clean.length > length ? `${clean.slice(0, length)}…` : clean;
};

function findExcerpt(text, pattern) {
  const sentences = text.split(/(?<=[。！？!?])|\n+/).map((item) => item.trim()).filter(Boolean);
  return sentences.find((sentence) => pattern.test(sentence)) || sentences[0] || text;
}

function countOccurrences(text, word) {
  return word ? text.split(word).length - 1 : 0;
}

function qualityCheck(content) {
  const paragraphs = content.split(/\n+/).filter((item) => item.trim()).length;
  const dialogueCount = (content.match(/[“「]/g) || []).length;
  let score = 94;
  const issues = [];

  const transition = findExcerpt(content, /突然|忽然|下一秒|与此同时/);
  if (/突然|忽然|下一秒|与此同时/.test(content)) {
    score -= 7;
    issues.push({
      id: 'q-transition', severity: 'medium', category: '情节衔接', title: '转折出现得较快，注意补足场景过渡',
      location: '含转折词的相关段落', excerpt: clip(transition),
      analysis: '转折词改变了场景或事件节奏，但前后缺少足够的感知、动作或时间提示，读者可能需要自行补齐过程。',
      suggestion: '在转折前增加一条环境变化或人物感知，不必拉长篇幅，只需让读者知道变化如何发生。',
    });
  }

  const emotion = findExcerpt(content, /平静|愤怒|害怕|犹豫|惊讶/);
  score -= paragraphs < 2 ? 6 : 3;
  issues.push({
    id: 'q-motivation', severity: 'medium', category: '人物行为', title: '情绪结论可以落到更具体的动作上',
    location: '人物反应所在段落', excerpt: clip(emotion),
    analysis: paragraphs < 2 ? '当前文本集中在一个段落，动作、对话与情绪变化挤在一起，行为动机不够容易辨认。' : '文本直接给出了情绪状态，如果同时呈现人物的细微动作，行为动机通常会更可信。',
    suggestion: '保留当前情节，在情绪词附近补充一个符合人物习惯的动作，让读者从细节中感知情绪。',
  });

  const logic = findExcerpt(content, /因为|所以|于是|为了|但是|却/);
  score -= 4;
  issues.push({
    id: 'q-causality', severity: 'low', category: '逻辑问题', title: '建议复核关键行动的因果链',
    location: '核心行动前后', excerpt: clip(logic),
    analysis: '这一段包含推动情节的关键动作。需要确认人物已经掌握行动所需的信息，并且行动成本与前文设定一致。',
    suggestion: '按“知道什么 → 为何行动 → 付出什么”三项自查；若信息在前文已经交代，则无需额外修改。',
  });

  if (content.length < 180) {
    score -= 5;
    issues.push({ id: 'q-length', severity: 'low', category: '检查范围', title: '文本较短，上下文判断覆盖有限', location: '全文', excerpt: clip(content, 45), analysis: '较短片段无法完整验证跨章节伏笔和人物前史。', suggestion: '正式检查时建议附上完整场景或相邻章节，以减少脱离上下文的误判。' });
  }

  return {
    kind: 'quality', score: Math.max(60, score),
    summary: issues.some((item) => item.severity === 'high') ? '发现需要优先处理的章节问题。' : '整体叙述较为顺畅，建议优先复核行为动机与情节过渡。',
    stats: { characters: content.length, paragraphs, dialogueCount },
    issues,
    strengths: ['叙事视角保持稳定', '主要场景明确', '未发现强制改写的情节'],
  };
}

function polishText(content) {
  const replacements = [
    { pattern: /非常/g, to: '格外', label: '非常' },
    { pattern: /十分/g, to: '颇为', label: '十分' },
    { pattern: /慢慢地/g, to: '缓缓', label: '慢慢地' },
    { pattern: /这个时候/g, to: '此时', label: '这个时候' },
    { pattern: /进行(检查|讨论|思考)/g, to: '$1', label: '冗余动词' },
  ];
  let polishedText = content;
  const changes = [];
  for (const item of replacements) {
    const matches = polishedText.match(item.pattern);
    if (!matches) continue;
    const sentence = findExcerpt(polishedText, item.pattern);
    const after = sentence.replace(item.pattern, item.to);
    polishedText = polishedText.replace(item.pattern, item.to);
    changes.push({ before: clip(sentence, 75), after: clip(after, 75), reason: item.label === '冗余动词' ? '删去不改变语义的冗余动词，让句子更利落。' : '减少泛化副词，保留原意的同时让表达更凝练。' });
  }
  if (!changes.length) {
    changes.push({ before: clip(content, 75), after: clip(content, 75), reason: '原文没有命中保守润色规则，因此不强行替换词句，避免改变作者风格。' });
  }
  return {
    kind: 'polish', polishedText, changes,
    originalLength: content.length, polishedLength: polishedText.length,
    preserved: ['人物与人物关系', '事件顺序与结局', '叙事视角', '核心情绪与原意'],
    note: changes[0].before === changes[0].after ? '原文表达已较凝练，本次未作强行改写。' : '本次采用保守润色，仅调整命中规则的表达。',
  };
}

function parseProfiles(profileText) {
  return profileText.split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const match = line.match(/^(.{1,16}?)[：:](.+)$/);
    return match ? { name: match[1].trim(), profile: match[2].trim() } : null;
  }).filter(Boolean).filter((item) => item.name.length <= 12);
}

function characterCheck(content, profileText) {
  const profiles = parseProfiles(profileText);
  const characters = profiles.map((item) => ({
    name: item.name,
    mentions: countOccurrences(content, item.name),
    status: content.includes(item.name) ? 'found' : 'missing',
  }));
  const conflicts = [];
  const rules = [
    { profile: /从不主动靠近水边|恐水|怕水/, action: /跳入|跳下|游向|冲进(?:河|海|湖)/, title: '涉水行为与既有恐惧设定冲突', suggestion: '若这是人物克服恐惧的关键场面，请补充足以推动他的动机或挣扎过程；否则调整行动方式。' },
    { profile: /冷静|克制/, action: /失控|大吼|歇斯底里|暴怒/, title: '激烈反应需要有足够的触发条件', suggestion: '保留冲突场面时，可在前文补充刺激逐步升级的过程，让人物突破常态显得有迹可循。' },
    { profile: /滴酒不沾|从不饮酒|讨厌酒/, action: /喝下|一饮而尽|举杯/, title: '饮酒行为与人物习惯不一致', suggestion: '确认此处是否为主动破例；若是，应交代场合与动机，若非情节需要则修改动作。' },
    { profile: /左撇子|惯用左手/, action: /右手(?:握|拿|写|拔)/, title: '惯用手描写与档案不一致', suggestion: '核对是否因另一只手拿有物品而临时换手；没有特殊原因时统一惯用手设定。' },
  ];

  for (const item of profiles) {
    if (!content.includes(item.name)) continue;
    const nameIndex = content.indexOf(item.name);
    const nearby = content.slice(Math.max(0, nameIndex - 80), nameIndex + 220);
    for (const rule of rules) {
      if (rule.profile.test(item.profile) && rule.action.test(content)) {
        conflicts.push({
          id: `c-${conflicts.length + 1}`, character: item.name, severity: 'high', title: rule.title,
          profileEvidence: clip(item.profile, 90), chapterEvidence: clip(findExcerpt(content, rule.action), 100),
          analysis: `档案中的“${clip(item.profile, 30)}”与本章相关行动形成明显张力。原型只提示矛盾，实际修改仍需结合作者设定。`,
          suggestion: rule.suggestion,
        });
        break;
      }
    }
    if (!conflicts.some((conflict) => conflict.character === item.name)) {
      conflicts.push({
        id: `c-${conflicts.length + 1}`, character: item.name, severity: 'low', title: '未发现明确冲突，建议关注长期状态',
        profileEvidence: clip(item.profile, 90), chapterEvidence: clip(nearby, 100),
        analysis: '当前规则未发现直接行为冲突，但伤势、知识范围和人物关系等长期状态仍需结合前后章节判断。',
        suggestion: '可在人物档案中继续补充伤势、已知信息和关系变化，后续真实模型将据此做更完整的核对。',
      });
    }
  }

  if (!characters.length) {
    conflicts.push({ id: 'c-profile', character: '人物档案', severity: 'low', title: '未识别到标准人物条目', profileEvidence: clip(profileText), chapterEvidence: clip(content), analysis: '当前模拟规则按“人物名：设定”逐行读取档案。', suggestion: '请使用每行一位人物的格式，例如“沈照：冷静克制，左撇子”。' });
  }
  const highCount = conflicts.filter((item) => item.severity === 'high').length;
  return {
    kind: 'character', score: Math.max(60, 96 - highCount * 18),
    summary: highCount ? `发现 ${highCount} 处需要优先核对的人物行为。` : '未发现明确的人物行为冲突。',
    characters, conflicts,
  };
}

function synopsisVersions(bookTitle, genre, summary) {
  const core = clip(summary, 230);
  const firstSentence = clip(summary.split(/[。！？!?]/)[0], 105);
  return {
    kind: 'synopsis',
    versions: [
      {
        id: 'literary', style: '出版凝练版', label: '稳重完整', description: '信息完整，适合作品详情与出版介绍',
        text: `${core}\n\n在命运与选择之间，他们必须决定：什么值得坚守，什么又必须放下。`,
        tags: ['主线清晰', '情绪克制', '故事感'],
      },
      {
        id: 'platform', style: '平台吸睛版', label: '节奏明快', description: '突出题材与冲突，适合网文平台作品页',
        text: `${firstSentence}！\n\n《${bookTitle}》——一场关于选择、代价与成长的${genre}故事。旧局已经开启，这一次，主角不再等待命运给出答案，而是要亲手改写结局。`,
        tags: ['冲突前置', '题材明确', '行动感'],
      },
      {
        id: 'suspense', style: '悬念氛围版', label: '留白勾人', description: '减少剧透，以疑问强化继续阅读的兴趣',
        text: `有些真相，只有在走到绝境时才会显露。\n\n${firstSentence}。然而，这仅仅是开始。被掩盖的往事、无法回避的选择，都在前方等待。\n\n《${bookTitle}》：当已知的一切被重新推翻，谁还能守住最初的自己？`,
        tags: ['悬念感', '低剧透', '氛围感'],
      },
    ],
  };
}

export function runMockTool(type, payload) {
  if (type === 'quality') return qualityCheck(payload.content);
  if (type === 'polish') return polishText(payload.content);
  if (type === 'character') return characterCheck(payload.content, payload.profile);
  if (type === 'synopsis') return synopsisVersions(payload.bookTitle, payload.genre, payload.content);
  throw new Error('Unknown tool type');
}
