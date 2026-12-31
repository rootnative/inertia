import type { SidebarsConfig } from '@docusaurus/plugin-content-docs'

const sidebars: SidebarsConfig = {
  docs: [
    { type: 'doc', id: 'index', label: 'Introduction' },
    { type: 'doc', id: 'installation', label: 'Installation' },
    {
      type: 'category',
      label: 'Primitives',
      collapsed: false,
      items: [
        'primitives/index',
        'primitives/view',
        'primitives/text',
        'primitives/image',
        'primitives/pressable',
        'primitives/scroll-view',
        'primitives/flat-list',
      ],
    },
    {
      type: 'category',
      label: 'Guides',
      collapsed: false,
      items: [
        { type: 'doc', id: 'transitions', label: 'Transitions' },
        {
          type: 'doc',
          id: 'spring-playground',
          label: 'Spring playground',
        },
        { type: 'doc', id: 'sequences', label: 'Sequences & repeat' },
        { type: 'doc', id: 'variants', label: 'Variants' },
        { type: 'doc', id: 'gestures', label: 'Gestures' },
        { type: 'doc', id: 'presence', label: 'Presence' },
        { type: 'doc', id: 'stagger', label: 'Stagger' },
        { type: 'doc', id: 'layout', label: 'Layout' },
        { type: 'doc', id: 'motion-config', label: 'MotionConfig' },
      ],
    },
    {
      type: 'category',
      label: 'Recipes',
      collapsed: false,
      items: [
        'recipes/index',
        'recipes/bottom-sheet',
        'recipes/expandable-card',
        'recipes/tab-bar',
      ],
    },
    {
      type: 'category',
      label: 'Adapters',
      collapsed: false,
      items: [
        { type: 'doc', id: 'gestures-adapter', label: 'Gestures adapter' },
        { type: 'doc', id: 'gradients', label: 'Gradients' },
        { type: 'doc', id: 'svg', label: 'SVG' },
      ],
    },
    {
      type: 'category',
      label: 'Tooling',
      collapsed: false,
      items: [
        { type: 'doc', id: 'static-export', label: 'Static export & SSR' },
        { type: 'doc', id: 'testing', label: 'Testing' },
        { type: 'doc', id: 'ai', label: 'AI agents & llms.txt' },
      ],
    },
    {
      type: 'category',
      label: 'Migrations',
      collapsed: false,
      items: [
        'migrations/from-reanimated',
        'migrations/from-moti',
        'migrations/from-react-spring',
        'migrations/from-framer-motion',
      ],
    },
    {
      type: 'category',
      label: 'API',
      collapsed: false,
      items: [
        'api/hooks',
        'api/create-motion-component',
        'api/transition-utilities',
        'api/reanimated-interop',
        'api/types',
      ],
    },
  ],
}

export default sidebars
