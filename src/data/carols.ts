export interface Carol {
  id: string;
  title: string;
  setting?: string;
  /** Performer of the recording. Empty when it could not be verified. */
  choir: string;
  youtubeId: string;
  /** Seconds into the video where the carol starts. Playback starts from 0 when unset. */
  start?: number;
  score: string;
}

type CarolInput = Omit<Carol, 'youtubeId' | 'score'> & { youtubeId?: string };

const carol = ({ youtubeId = '', ...rest }: CarolInput): Carol => ({
  ...rest,
  youtubeId,
  score: `/scores/${rest.id}.webp`,
});

export const carols: Carol[] = [
  carol({ id: 'o-holy-night', title: 'O Holy Night', choir: '', youtubeId: 'gTFG_nvreoI', start: 5 }),
  carol({ id: 'silent-night', title: 'Silent Night', choir: 'The Sixteen', youtubeId: 'zjGtlshgX4s' }),
  carol({ id: 'o-come-all-ye-faithful', title: 'O Come All Ye Faithful', choir: 'The Sixteen', youtubeId: 'oqyh9UfT7mo' }),
  carol({ id: 'hark-the-herald-angels-sing', title: 'Hark! The Herald Angels Sing', choir: 'The Sixteen', youtubeId: 'JBmCsPSYLnE' }),
  carol({ id: 'o-little-town-of-bethlehem', title: 'O Little Town of Bethlehem', setting: 'Forest Green', choir: 'The Sixteen', youtubeId: 'T6IXXFUI-E8' }),
  carol({ id: 'once-in-royal-davids-city', title: "Once in Royal David's City", choir: 'The Sixteen', youtubeId: '4FaWiZk8rs4' }),
  carol({ id: 'away-in-a-manger', title: 'Away in a Manger', choir: 'The Sixteen', youtubeId: 'y6KK3o3jAj0' }),
  carol({ id: 'in-the-bleak-midwinter-holst', title: 'In the Bleak Midwinter', setting: 'Holst', choir: 'The Sixteen', youtubeId: '_Dwb4zD7uQ4' }),
  carol({ id: 'in-the-bleak-midwinter-darke', title: 'In the Bleak Midwinter', setting: 'Darke', choir: 'The Sixteen', youtubeId: 'FXswG4fh3_A' }),
  carol({ id: 'ding-dong-merrily-on-high', title: 'Ding Dong! Merrily on High', choir: 'The Sixteen', youtubeId: 'ReEs_e5Ereg' }),
  carol({ id: 'the-holly-and-the-ivy', title: 'The Holly and the Ivy', choir: 'The Sixteen', youtubeId: '5hq9lO6XVlU' }),
  carol({ id: 'god-rest-ye-merry-gentlemen', title: 'God Rest Ye Merry, Gentlemen', choir: 'The Sixteen', youtubeId: '_smCqPFIokw' }),
  carol({ id: 'good-king-wenceslas', title: 'Good King Wenceslas', choir: 'The Sixteen', youtubeId: '65oI3u506VY' }),
  carol({ id: 'the-first-nowell', title: 'The First Nowell', choir: 'The Sixteen', youtubeId: 'EnswOxF1UXE' }),
  carol({ id: 'we-three-kings', title: 'We Three Kings', choir: 'Magdalen College Choir, Oxford', youtubeId: '7jS3CGPpcHk', start: 4 }),
  carol({ id: 'joy-to-the-world', title: 'Joy to the World', choir: 'The Cambridge Singers', youtubeId: 'GP1L-QgXWCg', start: 13 }),
  carol({ id: 'while-shepherds-watched', title: 'While Shepherds Watched', choir: 'The Sixteen', youtubeId: 'hHyIagxehxY' }),
  carol({ id: 'carol-of-the-bells', title: 'Carol of the Bells', choir: 'The Sixteen', youtubeId: 'z7iJpBB9BE4' }),
  carol({ id: 'o-come-o-come-emmanuel', title: 'O Come, O Come, Emmanuel', choir: 'The Sixteen', youtubeId: 'ZZJkZc7Hph4' }),
  carol({ id: 'it-came-upon-the-midnight-clear', title: 'It Came Upon the Midnight Clear', choir: 'The Sixteen', youtubeId: 'sIKb3-1X2Gg' }),
  carol({ id: 'angels-from-the-realms-of-glory', title: 'Angels from the Realms of Glory', choir: 'The Sixteen', youtubeId: 'uZUicOetIUo' }),
  carol({ id: 'see-amid-the-winters-snow', title: "See Amid the Winter's Snow", choir: 'The Sixteen', youtubeId: 'jgf1EOXJgkI' }),
  carol({ id: 'deck-the-hall', title: 'Deck the Hall', choir: 'The Sixteen', youtubeId: 'ZT0jPedLw5s' }),
  carol({ id: 'i-saw-three-ships', title: 'I Saw Three Ships', choir: 'The Sixteen', youtubeId: 'tyRMLvqWqIE' }),
  carol({ id: 'sussex-carol', title: 'Sussex Carol', choir: 'The Sixteen', youtubeId: 'NV-O54nAVjI' }),
  carol({ id: 'coventry-carol', title: 'Coventry Carol', choir: 'The Sixteen', youtubeId: '2ODbgv1OrR0' }),
  carol({ id: 'gaudete', title: 'Gaudete', choir: 'Tenebrae', youtubeId: '1Bt8I7RlOD4' }),
  carol({ id: 'in-dulci-jubilo', title: 'In Dulci Jubilo', choir: 'The Sixteen', youtubeId: 'lFKSc3V4UAs' }),
  carol({ id: 'jesus-christ-the-apple-tree', title: 'Jesus Christ the Apple Tree', choir: 'The Sixteen', youtubeId: '78rwIocsHGI' }),
  carol({ id: 'gabriels-message', title: "Gabriel's Message", choir: 'The Sixteen', youtubeId: 'gT7--nNvZjQ' }),
  carol({ id: 'bethlehem-down', title: 'Bethlehem Down', choir: 'The Sixteen', youtubeId: 'yhkNf7m0a0g' }),
];
