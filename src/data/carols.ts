export type Choir = 'The Sixteen' | 'Tenebrae';

export interface Carol {
  id: string;
  title: string;
  setting?: string;
  choir: Choir;
  youtubeId: string;
  score: string;
}

type CarolInput = Omit<Carol, 'youtubeId' | 'score'> & { youtubeId?: string };

const carol = ({ youtubeId = '', ...rest }: CarolInput): Carol => ({
  ...rest,
  youtubeId,
  score: `/scores/${rest.id}.png`,
});

export const carols: Carol[] = [
  carol({ id: 'o-holy-night', title: 'O Holy Night', choir: 'Tenebrae' }),
  carol({ id: 'silent-night', title: 'Silent Night', choir: 'The Sixteen' }),
  carol({ id: 'o-come-all-ye-faithful', title: 'O Come All Ye Faithful', choir: 'The Sixteen' }),
  carol({ id: 'hark-the-herald-angels-sing', title: 'Hark! The Herald Angels Sing', choir: 'The Sixteen' }),
  carol({ id: 'o-little-town-of-bethlehem', title: 'O Little Town of Bethlehem', setting: 'Forest Green', choir: 'The Sixteen' }),
  carol({ id: 'once-in-royal-davids-city', title: "Once in Royal David's City", choir: 'The Sixteen' }),
  carol({ id: 'away-in-a-manger', title: 'Away in a Manger', choir: 'The Sixteen' }),
  carol({ id: 'in-the-bleak-midwinter-holst', title: 'In the Bleak Midwinter', setting: 'Holst', choir: 'The Sixteen' }),
  carol({ id: 'in-the-bleak-midwinter-darke', title: 'In the Bleak Midwinter', setting: 'Darke', choir: 'The Sixteen' }),
  carol({ id: 'ding-dong-merrily-on-high', title: 'Ding Dong! Merrily on High', choir: 'The Sixteen' }),
  carol({ id: 'the-holly-and-the-ivy', title: 'The Holly and the Ivy', choir: 'The Sixteen' }),
  carol({ id: 'god-rest-ye-merry-gentlemen', title: 'God Rest Ye Merry, Gentlemen', choir: 'The Sixteen' }),
  carol({ id: 'good-king-wenceslas', title: 'Good King Wenceslas', choir: 'The Sixteen' }),
  carol({ id: 'the-first-nowell', title: 'The First Nowell', choir: 'The Sixteen' }),
  carol({ id: 'we-three-kings', title: 'We Three Kings', choir: 'Tenebrae' }),
  carol({ id: 'joy-to-the-world', title: 'Joy to the World', choir: 'Tenebrae' }),
  carol({ id: 'while-shepherds-watched', title: 'While Shepherds Watched', choir: 'The Sixteen' }),
  carol({ id: 'carol-of-the-bells', title: 'Carol of the Bells', choir: 'The Sixteen' }),
  carol({ id: 'o-come-o-come-emmanuel', title: 'O Come, O Come, Emmanuel', choir: 'The Sixteen' }),
  carol({ id: 'it-came-upon-the-midnight-clear', title: 'It Came Upon the Midnight Clear', choir: 'The Sixteen' }),
  carol({ id: 'angels-from-the-realms-of-glory', title: 'Angels from the Realms of Glory', choir: 'The Sixteen' }),
  carol({ id: 'see-amid-the-winters-snow', title: "See Amid the Winter's Snow", choir: 'The Sixteen' }),
  carol({ id: 'deck-the-hall', title: 'Deck the Hall', choir: 'The Sixteen' }),
  carol({ id: 'i-saw-three-ships', title: 'I Saw Three Ships', choir: 'The Sixteen' }),
  carol({ id: 'sussex-carol', title: 'Sussex Carol', choir: 'The Sixteen' }),
  carol({ id: 'coventry-carol', title: 'Coventry Carol', choir: 'The Sixteen' }),
  carol({ id: 'gaudete', title: 'Gaudete', choir: 'Tenebrae' }),
  carol({ id: 'in-dulci-jubilo', title: 'In Dulci Jubilo', choir: 'The Sixteen' }),
  carol({ id: 'jesus-christ-the-apple-tree', title: 'Jesus Christ the Apple Tree', choir: 'The Sixteen' }),
  carol({ id: 'gabriels-message', title: "Gabriel's Message", choir: 'The Sixteen' }),
];
