export const STARTER_TITLE = "Hello, Wizard";

export function todayIso(now: Date = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function starterDocument(date: string = todayIso()): string {
  return `<head>
  <title>${STARTER_TITLE}</title>
  <description>A new post, waiting for its words.</description>
  <keywords>draft</keywords>
  <date>${date}</date>
  <caption>Swipe through. Written in Newspapper Wizard.</caption>
  <hashtags>#newspapper</hashtags>
</head>

<body>
  <Slide>
    <Kicker>New post</Kicker>
    <Heading size="xl">{title}</Heading>
    <Text emphasis="muted">Type on the left, or double-click a slide for the palette.</Text>
  </Slide>

  <Slide>
    <Heading>The second slide</Heading>
    <List>
      <Item>Double-click a slide to drag components into it</Item>
      <Item>Click anything in the preview to select it</Item>
    </List>
    <Source>{date}</Source>
    <PageCounter />
  </Slide>
</body>
`;
}
