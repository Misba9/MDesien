export type Post = {
  slug: string
  title: string
  excerpt: string
  category: string
  date: string
  image: string
  imageSize: {
    width: number
    height: number
  }
  gallery?: Array<{
    src: string
    width: number
    height: number
    afterParagraph: number
  }>
  body: string[]
  keywords: string[]
}

export const posts: Post[] = [
  {
    slug: 'the-art-of-creating-spaces-that-feel-right',
    title: 'The Art of Creating Spaces That Feel Right',
    excerpt:
      'Beyond aesthetics, designing spaces that shape everyday experiences.',
    category: 'Interiors',
    date: '2026-12-01',
    image: '/blogs-img/blog-5a.jpeg',
    imageSize: { width: 1135, height: 928 },
    gallery: [
      {
        src: '/blogs-img/blog-5b.jpeg',
        width: 1376,
        height: 768,
        afterParagraph: 1,
      },
    ],
    body: [
      'We often remember spaces not just for how they looked, but for how they made us feel. A room that feels calm, a corner that invites us to pause or a space that naturally brings people together — these experiences are often the result of thoughtful design.',
      'The way a space is planned, the proportions of a room, the movement within it and the relationship between light and surroundings can influence how we experience it. Design has the ability to make a space feel open, intimate, welcoming or restful, often without us consciously noticing why.',
      'Natural light, considered colour palettes, layered textures and carefully placed furniture all contribute to this experience. Sometimes, it is the simplicity of a layout or the quiet balance between elements that makes a space feel effortless.',
      'Good design is not always about making a statement. It is about understanding how a space is experienced throughout the day — how it welcomes us, supports our routines and creates moments of comfort.',
      'When every element works in harmony, a space begins to feel instinctive. Nothing feels forced, nothing feels out of place. It simply feels right.',
      'Because great design is not only seen. It is felt, experienced and lived every day.',
    ],
    keywords: [
      'Experiential interior design',
      'Emotional design',
      'Human-centred spaces',
      'Spatial experience',
      'Interior atmosphere',
      'Thoughtful interior design',
    ],
  },
  {
    slug: 'designing-for-today-creating-for-tomorrow',
    title: 'Designing for Today, Creating for Tomorrow',
    excerpt:
      'Why timeless design, functionality and thoughtful material choices matter.',
    category: 'Interiors',
    date: '2026-11-25',
    image: '/blogs-img/blog-4a.jpeg',
    imageSize: { width: 1303, height: 768 },
    gallery: [
      {
        src: '/blogs-img/blog-4b.jpeg',
        width: 1376,
        height: 768,
        afterParagraph: 3,
      },
    ],
    body: [
      'Design is not just about how a space looks today. It is about how it continues to feel, function and evolve over the years.',
      'In a world where design trends constantly change, creating spaces that stand the test of time requires a more thoughtful approach. Timeless design is not about avoiding contemporary ideas; it is about making choices that remain meaningful long after a trend has passed.',
      'Functionality is at the heart of this process. A well-designed space should respond to everyday needs, make movement effortless and offer comfort without compromising aesthetics. When planning, proportion, storage, lighting and circulation are considered carefully, a space becomes as enjoyable to live in as it is to look at.',
      'Material choices matter just as much. Natural materials, durable finishes and textures that age gracefully can bring lasting character to interiors. Choosing materials not only for their appearance but also for their quality, maintenance and longevity helps create spaces that remain relevant and beautiful over time.',
      'Good design also understands that life changes. Spaces should allow flexibility, adapt to evolving needs and accommodate new experiences without losing their identity.',
      'Perhaps designing for the future is simply about making thoughtful decisions today — decisions that balance beauty, practicality and lasting value.',
      'Because the best spaces are not designed just for the moment. They are designed to be lived in, loved and appreciated for years to come.',
    ],
    keywords: [
      'Timeless interior design',
      'Functional interior design',
      'Sustainable material choices',
      'Future-ready spaces',
      'Durable interior finishes',
      'Flexible home design',
    ],
  },
  {
    slug: 'the-little-details-that-make-a-big-difference',
    title: 'The Little Details That Make a Big Difference',
    excerpt:
      'The role of materials, lighting, textures and detailing in creating beautiful interiors.',
    category: 'Interiors',
    date: '2026-11-20',
    image: '/blogs-img/blog-3a.jpeg',
    imageSize: { width: 1376, height: 768 },
    gallery: [
      {
        src: '/blogs-img/blog-3b.jpeg',
        width: 722,
        height: 513,
        afterParagraph: 1,
      },
      {
        src: '/blogs-img/blog-3c.jpeg',
        width: 777,
        height: 499,
        afterParagraph: 3,
      },
    ],
    body: [
      'A beautiful interior is rarely defined by one grand element. Often, it is the little details — the way light falls on a surface, the contrast of textures, the choice of a material or the precision of a finish — that make a space truly memorable.',
      'Materials bring character to a space. Natural wood adds warmth, stone introduces depth, metal lends subtle elegance and fabrics soften the overall feel. When thoughtfully combined, these elements create a balance that makes an interior feel cohesive rather than simply decorated.',
      'Lighting plays an equally important role. Beyond illuminating a room, it shapes the mood, highlights architectural features and brings materials to life. A combination of natural light, ambient lighting and carefully placed accent lights can transform how a space feels throughout the day.',
      'Textures add another layer of richness. Smooth surfaces, tactile fabrics, subtle patterns, fluted finishes and natural materials create visual interest without overwhelming a space. It is often the interplay between these elements that gives an interior its depth and personality.',
      'And then there is detailing — the fine lines, thoughtful transitions, well-proportioned joinery, carefully aligned finishes and elements that may not immediately catch the eye but quietly contribute to the overall experience.',
      'Good design is about knowing when to add, when to simplify and how every element works together.',
      'Because sometimes, it is not the grand gestures that make a space beautiful, but the little details that make everything feel just right.',
    ],
    keywords: [
      'Interior design details',
      'Materials and finishes',
      'Interior lighting design',
      'Texture in interiors',
      'Architectural detailing',
      'Luxury interior design',
    ],
  },
  {
    slug: 'from-paper-to-reality',
    title: 'From Paper to Reality',
    excerpt:
      'The journey of translating an architectural vision into a finished space.',
    category: 'Practice',
    date: '2026-11-15',
    image: '/blogs-img/blog-2a.jpeg',
    imageSize: { width: 1497, height: 1491 },
    gallery: [
      {
        src: '/blogs-img/blog-2b.jpeg',
        width: 1600,
        height: 1193,
        afterParagraph: 2,
      },
    ],
    body: [
      'Every beautiful space begins with an idea. Sometimes it starts with a simple sketch, an inspiration image or a conversation about how a space should look and feel. But transforming that initial thought into a finished reality is a journey that involves much more than design.',
      'It begins with understanding the people, the purpose of the space and the way it will be experienced. Ideas gradually take shape through layouts, drawings, material selections and detailed 3D visualisations, allowing every element to be thoughtfully planned before execution begins.',
      'But the real journey unfolds on site.',
      'A drawing on paper must now translate into actual dimensions, materials, textures and finishes. Decisions that once existed on a screen become tangible — the warmth of wood, the character of stone, the play of natural light and the details that bring everything together.',
      'This process requires close coordination, technical understanding and attention to detail. From architects and designers to contractors, craftsmen and vendors, every person plays an important role in turning the vision into reality.',
      'And, as with every creative journey, there are adjustments along the way. Some ideas evolve, certain details are refined and unexpected challenges call for practical solutions. The key is to preserve the original design intent while making thoughtful decisions at every stage.',
      'Perhaps the most rewarding moment is when a once-empty space finally comes together — when drawings become rooms, materials find their place and an idea begins to feel real.',
      'Because great design is not just about imagining beautiful spaces. It is about having the vision, patience and precision to bring them to life.',
    ],
    keywords: [
      'Architectural design process',
      'Interior design execution',
      'Design to reality',
      'Construction coordination',
      'Material selection',
      '3D visualisation',
    ],
  },
  {
    slug: 'the-beauty-of-a-home-that-feels-like-you',
    title: 'The Beauty of a Home That Feels Like You',
    excerpt:
      'Why personalisation matters more than following design trends.',
    category: 'Interiors',
    date: '2026-11-10',
    image: '/blogs-img/blog-1.png',
    imageSize: { width: 1536, height: 1024 },
    body: [
      'A beautiful home is not necessarily one that follows the latest trends. It is one that reflects the people who live in it.',
      'A home becomes beautiful when it reflects the people, memories and moments that make it uniquely yours.',
      'Every home has a story, shaped by the personalities, preferences and everyday lives of its inhabitants. For some, it is a quiet corner filled with natural light and books. For others, it is a welcoming living room where family and friends come together. It is these little details that give a home its character.',
      'Design trends can inspire us, introduce new materials and bring fresh perspectives. But trends come and go. What truly lasts is a space that feels comfortable, meaningful and personal.',
      'The choice of colours, furniture, lighting and materials should go beyond aesthetics. It should reflect how you live, what you love and what makes you feel at ease. Sometimes, it is a cherished piece of furniture, a favourite artwork or a thoughtfully designed corner that gives a space its unique identity.',
      'A well-designed home is also one that understands everyday living. It balances beauty with functionality, creates room for evolving needs and makes even the simplest routines feel special.',
      'Perhaps the real beauty of interior design lies not in creating spaces that impress everyone, but in creating spaces that mean something to the people who call them home.',
      "Because the most beautiful homes aren't the ones that follow a trend. They are the ones that feel unmistakably yours.",
    ],
    keywords: [
      'Personalised interior design',
      'Home interiors',
      'Residential interior design',
      'Timeless home design',
      'Interior design trends',
    ],
  },
]

export function getPost(slug: string) {
  return posts.find((post) => post.slug === slug)
}
