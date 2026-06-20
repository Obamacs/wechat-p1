// 模特档案 — Model Profile
// Photographer: Yiyi Wu

const modelProfile = {
  name: 'WU YIYI',
  nameCn: '吴一一',
  title: 'FASHION MODEL',
  location: 'Shanghai / Paris',
  agency: 'ELITE MODEL MANAGEMENT',
  agencyCn: '精英模特管理',

  stats: {
    height: { label: 'HEIGHT', value: '171', unit: 'cm' },
    bust: { label: 'BUST', value: '84', unit: 'cm' },
    waist: { label: 'WAIST', value: '60', unit: 'cm' },
    hips: { label: 'HIPS', value: '90', unit: 'cm' },
    shoes: { label: 'SHOES', value: '36', unit: 'EU' },
    hair: { label: 'HAIR', value: 'Black', unit: '' },
    eyes: { label: 'EYES', value: 'Brown', unit: '' }
  },

  bio: 'Discovered at sixteen among the dissolving neon of Shanghai after midnight, Wu Yiyi carries the quiet architecture of the city in her bones — part colonial shadow, part future tense. Her walk is a study in deliberate weightlessness, each step a negotiation between gravity and grace. She has walked for Dior, Chanel, and McQueen; lent her face to campaigns that redefined the vocabulary of beauty in the Asia-Pacific market; and moved between Paris and Shanghai with the fluency of someone who understands that the self is the only garment that travels light.',

  bioCn: '十六岁那年，在上海午夜渐散的霓虹中被发掘。吴一一身上承载着这座城市安静的建筑感——一半殖民地阴影，一半未来时态。她的台步是刻意轻量的研究，每一步都在重力与优雅之间谈判。曾为 Dior、Chanel、McQueen 走秀，为重新定义亚太市场美学词汇的广告出镜，游走于巴黎与上海之间，深知自我是唯一一件轻装上路的衣裳。',

  editorials: [
    'VOGUE China · March 2025',
    'Harper\'s BAZAAR · September 2025',
    'ELLE France · January 2026',
    'W Magazine · April 2026'
  ],

  contact: {
    email: 'booking@elitemodel.com',
    wechat: 'elitemodel_sh',
    instagram: '@wuyiyi_official'
  }
}

module.exports = { modelProfile }
