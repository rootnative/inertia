import { render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { Motion, Presence } from '../index'

// Regression: `<Presence>` held its children in maps keyed by `child.key`,
// and React asks a key to be unique only within its own list. Two sibling
// lists that numbered their children the same way collided: the later list
// won every key, and the earlier list never rendered at all.

const ids = ['1', '2']

function Item({ label }: { label: string }) {
  return (
    <Motion.View
      testID={label}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ type: 'timing', duration: 10_000 }}
    >
      <Text>{label}</Text>
    </Motion.View>
  )
}

/** Rendered sibling order, read off the tree rather than off our own state. */
function order(): string[] {
  return screen
    .getAllByTestId(/^(tag|user) \d$/)
    .map((node) => (node.props as { testID: string }).testID)
}

describe('Presence — two lists with the same keys', () => {
  it('renders every child of both lists', () => {
    render(
      <Presence>
        {ids.map((id) => (
          <Item key={id} label={`tag ${id}`} />
        ))}
        {ids.map((id) => (
          <Item key={id} label={`user ${id}`} />
        ))}
      </Presence>,
    )
    expect(order()).toEqual(['tag 1', 'tag 2', 'user 1', 'user 2'])
  })

  it('removes only the list the departing child belongs to', () => {
    const list = (tags: string[]) => (
      <Presence>
        {tags.map((id) => (
          <Item key={id} label={`tag ${id}`} />
        ))}
        {ids.map((id) => (
          <Item key={id} label={`user ${id}`} />
        ))}
      </Presence>
    )
    const { rerender } = render(list(ids))
    rerender(list(['1']))
    // `tag 2` is still on screen while its exit plays, in its own place, and
    // no copy of a user is left over.
    expect(order()).toEqual(['tag 1', 'tag 2', 'user 1', 'user 2'])
  })
})
