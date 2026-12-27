export const INDIA_XI = [
  { name: 'Rohit Sharma', role: 'Opener' },
  { name: 'Yashasvi Jaiswal', role: 'Opener' },
  { name: 'Virat Kohli', role: 'Top Order' },
  { name: 'Suryakumar Yadav', role: 'Middle Order' },
  { name: 'Rishabh Pant', role: 'WK-Batter' },
  { name: 'Hardik Pandya', role: 'All-Rounder' },
  { name: 'Ravindra Jadeja', role: 'All-Rounder' },
  { name: 'Axar Patel', role: 'All-Rounder' },
  { name: 'Jasprit Bumrah', role: 'Fast Bowler' },
  { name: 'Mohammed Siraj', role: 'Fast Bowler' },
  { name: 'Kuldeep Yadav', role: 'Spinner' },
];

export const INDIA_BOWLERS = [
  'Jasprit Bumrah',
  'Mohammed Siraj',
  'Hardik Pandya',
  'Kuldeep Yadav',
  'Axar Patel',
  'Ravindra Jadeja',
];

export const AUSTRALIA_XI = [
  { name: 'Travis Head', role: 'Opener' },
  { name: 'Mitchell Marsh', role: 'Opener' },
  { name: 'Steven Smith', role: 'Top Order' },
  { name: 'Glenn Maxwell', role: 'All-Rounder' },
  { name: 'Josh Inglis', role: 'WK-Batter' },
  { name: 'Marcus Stoinis', role: 'All-Rounder' },
  { name: 'Tim David', role: 'Finisher' },
  { name: 'Pat Cummins', role: 'Fast Bowler' },
  { name: 'Mitchell Starc', role: 'Fast Bowler' },
  { name: 'Adam Zampa', role: 'Spinner' },
  { name: 'Josh Hazlewood', role: 'Fast Bowler' },
];

export const AUSTRALIA_BOWLERS = [
  'Mitchell Starc',
  'Josh Hazlewood',
  'Pat Cummins',
  'Adam Zampa',
  'Glenn Maxwell',
  'Marcus Stoinis',
];

export function formatOvers(legalBalls) {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

export function calcRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
}

export function getBucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scorePrediction(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  if (predictedBucket === actualBucket) {
    return { result: 'exact', points: 10, actualBucket };
  }
  const order = ['0-5', '6-10', '11+'];
  const diff = Math.abs(order.indexOf(predictedBucket) - order.indexOf(actualBucket));
  if (diff === 1) {
    return { result: 'closest', points: 3, actualBucket };
  }
  return { result: 'miss', points: 0, actualBucket };
}

function createInningsState({ inningsNumber, battingTeam, battingCode, battingXI, bowlingTeam, bowlingCode, bowlingList }) {
  return {
    inningsNumber,
    battingTeam,
    battingCode,
    bowlingTeam,
    bowlingCode,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    battingOrder: battingXI.map((p) => p.name),
    bowlingOrder: bowlingList,
    strikerIndex: 0,
    nonStrikerIndex: 1,
    nextBatsmanIndex: 2,
    bowlerIndex: 0,
    battingStats: battingXI.map((p, idx) => ({
      name: p.name,
      role: p.role,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissal: '',
      hasBatted: idx < 2,
    })),
    bowlingStats: bowlingList.map((name) => ({
      name,
      overs: 0,
      balls: 0,
      maidens: 0,
      runs: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
      currentOverRuns: 0,
    })),
    fallOfWickets: [],
    currentOverBalls: [],
    overSummaries: [],
  };
}

export function createInitialMatch(matchId = 'demo', intervalMs = 3000) {
  return {
    matchId,
    title: 'India vs Australia',
    series: 'Krikbuzz Premier T20 Series',
    format: 'T20',
    venue: 'Eden Gardens, Kolkata',
    toss: 'India won the toss and elected to bat',
    status: 'live',
    totalOvers: 20,
    teams: {
      home: { name: 'India', code: 'IND', color: '#22C55E' },
      away: { name: 'Australia', code: 'AUS', color: '#F59E0B' },
    },
    currentInningsIndex: 0,
    target: null,
    resultText: '',
    lastSeq: 0,
    innings: [
      createInningsState({
        inningsNumber: 1,
        battingTeam: 'India',
        battingCode: 'IND',
        battingXI: INDIA_XI,
        bowlingTeam: 'Australia',
        bowlingCode: 'AUS',
        bowlingList: AUSTRALIA_BOWLERS,
      }),
      createInningsState({
        inningsNumber: 2,
        battingTeam: 'Australia',
        battingCode: 'AUS',
        battingXI: AUSTRALIA_XI,
        bowlingTeam: 'India',
        bowlingCode: 'IND',
        bowlingList: INDIA_BOWLERS,
      }),
    ],
    simulator: {
      running: true,
      paused: false,
      intervalMs,
      lastBallAt: null,
    },
    aiSummary: {
      inningsNumber: null,
      summary: '',
      highlights: [],
      generatedAt: null,
    },
  };
}

export function rollBallOutcome() {
  const r = Math.random();
  if (r < 0.28) return { runs: 0, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false };
  if (r < 0.62) return { runs: 1, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false };
  if (r < 0.74) return { runs: 2, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false };
  if (r < 0.86) return { runs: 4, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false };
  if (r < 0.915) return { runs: 6, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false };
  if (r < 0.95) {
    const types = ['caught', 'bowled', 'lbw', 'caught behind'];
    return {
      runs: 0,
      extraRuns: 0,
      extraType: 'none',
      isLegal: true,
      isWicket: true,
      wicketType: types[Math.floor(Math.random() * types.length)],
    };
  }
  if (r < 0.978) return { runs: 0, extraRuns: 1, extraType: 'wide', isLegal: false, isWicket: false };
  if (r < 0.992) {
    const nbRuns = Math.random() < 0.5 ? 0 : Math.random() < 0.7 ? 1 : 4;
    return { runs: nbRuns, extraRuns: 1, extraType: 'noball', isLegal: false, isWicket: false };
  }
  return { runs: 0, extraRuns: 1, extraType: 'legbye', isLegal: true, isWicket: false };
}

export function generateFallbackCommentary(ball, innings) {
  const { batsman, bowler, runs, extraType, isWicket, wicketType, displayOver } = ball;
  if (isWicket) {
    const tag = wicketType === 'bowled' ? 'timber rattled!' : wicketType === 'lbw' ? 'trapped right in front!' : 'straight into safe hands!';
    return `${displayOver}: WICKET! ${bowler} strikes against ${batsman} — ${tag}`;
  }
  if (extraType === 'wide') return `${displayOver}: ${bowler} drifts down the leg side, called wide by the umpire.`;
  if (extraType === 'noball') return `${displayOver}: Overstepped! No-ball from ${bowler}${runs > 0 ? ` and ${batsman} puts it away for ${runs}` : ''}.`;
  if (extraType === 'legbye') return `${displayOver}: Deflected off the pad, ${batsman} steals a quick leg bye.`;
  if (runs === 6) return `${displayOver}: MASSIVE SIX! ${batsman} sends ${bowler} soaring over the ropes into the stands!`;
  if (runs === 4) return `${displayOver}: Cracking shot! ${batsman} threads the gap off ${bowler} for four.`;
  if (runs === 2) return `${displayOver}: Good placement into the deep by ${batsman}, pushes hard for a comfortable couple.`;
  if (runs === 1) return `${displayOver}: ${batsman} rotates the strike neatly off ${bowler} with a single.`;
  return `${displayOver}: Sharp delivery from ${bowler}, defended solidly by ${batsman}. ${innings.battingCode} move to ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}.`;
}

/**
 * Applies a single delivery to the match state (mutates a cloned copy and returns { match, ball, overCompleted, completedOverNumber, inningsCompleted, matchCompleted }).
 */
export function applyDelivery(currentMatch, customOutcome = null) {
  const match = JSON.parse(JSON.stringify(currentMatch));
  if (match.status === 'completed') {
    return { match, ball: null, skipped: true };
  }
  if (match.status === 'innings_break') {
    match.status = 'live';
    match.currentInningsIndex = 1;
  }

  const innings = match.innings[match.currentInningsIndex];
  if (!innings) return { match, ball: null, skipped: true };

  const outcome = customOutcome || rollBallOutcome();
  const striker = innings.battingStats[innings.strikerIndex];
  const nonStriker = innings.battingStats[innings.nonStrikerIndex];
  const bowler = innings.bowlingStats[innings.bowlerIndex];

  const overIndexBefore = Math.floor(innings.legalBalls / 6);
  const ballInOverBefore = innings.legalBalls % 6;
  const ballNumberInOver = outcome.isLegal ? ballInOverBefore + 1 : ballInOverBefore;
  const displayOver = outcome.isLegal
    ? `${overIndexBefore}.${ballNumberInOver}`
    : `${overIndexBefore}.${ballInOverBefore}`;

  const totalRuns = outcome.runs + outcome.extraRuns;
  innings.runs += totalRuns;

  if (outcome.extraType === 'wide') {
    innings.extras.wides += outcome.extraRuns;
    innings.extras.total += outcome.extraRuns;
    bowler.wides += 1;
    bowler.runs += totalRuns;
    bowler.currentOverRuns += totalRuns;
  } else if (outcome.extraType === 'noball') {
    innings.extras.noBalls += outcome.extraRuns;
    innings.extras.total += outcome.extraRuns;
    bowler.noBalls += 1;
    bowler.runs += totalRuns;
    bowler.currentOverRuns += totalRuns;
    striker.runs += outcome.runs;
    striker.balls += 1;
    if (outcome.runs === 4) striker.fours += 1;
    if (outcome.runs === 6) striker.sixes += 1;
  } else if (outcome.extraType === 'bye' || outcome.extraType === 'legbye') {
    if (outcome.extraType === 'bye') innings.extras.byes += outcome.extraRuns;
    else innings.extras.legByes += outcome.extraRuns;
    innings.extras.total += outcome.extraRuns;
    striker.balls += 1;
    bowler.balls += 1;
    innings.legalBalls += 1;
  } else {
    striker.runs += outcome.runs;
    striker.balls += 1;
    if (outcome.runs === 4) striker.fours += 1;
    if (outcome.runs === 6) striker.sixes += 1;
    bowler.runs += outcome.runs;
    bowler.currentOverRuns += outcome.runs;
    bowler.balls += 1;
    innings.legalBalls += 1;
  }

  let outcomeLabel = String(outcome.runs);
  if (outcome.isWicket) outcomeLabel = 'W';
  else if (outcome.extraType === 'wide') outcomeLabel = outcome.extraRuns > 1 ? `${outcome.extraRuns}WD` : 'WD';
  else if (outcome.extraType === 'noball') outcomeLabel = outcome.runs > 0 ? `${outcome.runs}+NB` : 'NB';
  else if (outcome.extraType === 'legbye') outcomeLabel = `${outcome.extraRuns}LB`;
  else if (outcome.extraType === 'bye') outcomeLabel = `${outcome.extraRuns}B`;

  let dismissedPlayer = '';
  if (outcome.isWicket) {
    innings.wickets += 1;
    bowler.wickets += 1;
    striker.isOut = true;
    dismissedPlayer = striker.name;
    const wType = outcome.wicketType || 'caught';
    striker.dismissal =
      wType === 'bowled'
        ? `b ${bowler.name}`
        : wType === 'lbw'
          ? `lbw b ${bowler.name}`
          : `c & b ${bowler.name}`;
    innings.fallOfWickets.push({
      wicket: innings.wickets,
      runs: innings.runs,
      overs: formatOvers(innings.legalBalls),
      player: striker.name,
    });
  }

  innings.currentOverBalls.push(outcomeLabel);
  bowler.overs = Number(formatOvers(bowler.balls));

  const nextSeq = (match.lastSeq || 0) + 1;
  match.lastSeq = nextSeq;
  match.simulator.lastBallAt = new Date().toISOString();

  const oversAfter = formatOvers(innings.legalBalls);
  const runRate = calcRunRate(innings.runs, innings.legalBalls);

  const ball = {
    matchId: match.matchId,
    seq: nextSeq,
    innings: innings.inningsNumber,
    over: overIndexBefore + 1,
    ballInOver: outcome.isLegal ? ballNumberInOver : ballInOverBefore,
    displayOver,
    batsman: striker.name,
    nonStriker: nonStriker?.name || '',
    bowler: bowler.name,
    runs: outcome.runs,
    extraRuns: outcome.extraRuns,
    totalRuns,
    extraType: outcome.extraType,
    isLegal: outcome.isLegal,
    isWicket: outcome.isWicket,
    wicketType: outcome.wicketType || '',
    dismissedPlayer,
    outcomeLabel,
    scoreAfter: {
      runs: innings.runs,
      wickets: innings.wickets,
      overs: oversAfter,
      legalBalls: innings.legalBalls,
      runRate,
    },
    commentary: '',
    commentarySource: 'pending',
    timestamp: new Date().toISOString(),
  };

  ball.commentary = generateFallbackCommentary(ball, innings);
  ball.commentarySource = 'fallback';

  // Strike rotation for runs on the ball
  const runSwap =
    outcome.extraType === 'wide'
      ? (outcome.extraRuns - 1) % 2 === 1
      : outcome.extraType === 'noball'
        ? outcome.runs % 2 === 1
        : outcome.extraType === 'bye' || outcome.extraType === 'legbye'
          ? outcome.extraRuns % 2 === 1
          : outcome.runs % 2 === 1;

  if (!outcome.isWicket && runSwap) {
    const tmp = innings.strikerIndex;
    innings.strikerIndex = innings.nonStrikerIndex;
    innings.nonStrikerIndex = tmp;
  }

  // Bring next batsman on wicket
  if (outcome.isWicket && innings.wickets < 10 && innings.nextBatsmanIndex < innings.battingStats.length) {
    innings.strikerIndex = innings.nextBatsmanIndex;
    innings.battingStats[innings.strikerIndex].hasBatted = true;
    innings.nextBatsmanIndex += 1;
  }

  // Over completion check
  let overCompleted = false;
  let completedOverSummary = null;
  if (outcome.isLegal && innings.legalBalls % 6 === 0) {
    overCompleted = true;
    const completedOverNumber = innings.legalBalls / 6;
    const overRuns = bowler.currentOverRuns;
    const overExtras = innings.currentOverBalls.reduce((acc, label) => {
      if (label.includes('WD') || label.includes('NB') || label.includes('LB') || label.includes('B')) {
        return acc + 1;
      }
      return acc;
    }, 0);
    const overWickets = innings.currentOverBalls.filter((l) => l === 'W').length;
    if (overRuns === 0 && overExtras === 0) bowler.maidens += 1;

    completedOverSummary = {
      innings: innings.inningsNumber,
      over: completedOverNumber,
      bowler: bowler.name,
      runs: innings.runs - (innings.overSummaries.length > 0 ? innings.overSummaries[innings.overSummaries.length - 1].totalRunsAfter : 0),
      wickets: overWickets,
      extras: overExtras,
      totalRunsAfter: innings.runs,
      totalWicketsAfter: innings.wickets,
      outcomes: [...innings.currentOverBalls],
    };

    innings.overSummaries.push(completedOverSummary);
    innings.currentOverBalls = [];
    bowler.currentOverRuns = 0;

    // Swap strike at end of over
    const tmp = innings.strikerIndex;
    innings.strikerIndex = innings.nonStrikerIndex;
    innings.nonStrikerIndex = tmp;

    // Rotate bowler
    innings.bowlerIndex = (innings.bowlerIndex + 1) % innings.bowlingStats.length;
  }

  // Check innings/match end conditions
  let inningsCompleted = false;
  let matchCompleted = false;
  const maxBalls = match.totalOvers * 6;

  if (match.currentInningsIndex === 0) {
    if (innings.wickets >= 10 || innings.legalBalls >= maxBalls) {
      inningsCompleted = true;
      match.target = innings.runs + 1;
      match.status = 'innings_break';
      match.resultText = `Innings Break — ${match.innings[1].battingCode} need ${match.target} runs in ${match.totalOvers} overs`;
    }
  } else {
    if (match.target && innings.runs >= match.target) {
      matchCompleted = true;
      const wktsLeft = 10 - innings.wickets;
      match.status = 'completed';
      match.resultText = `${innings.battingTeam} won by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'}`;
    } else if (innings.wickets >= 10 || innings.legalBalls >= maxBalls) {
      matchCompleted = true;
      match.status = 'completed';
      const firstRuns = match.innings[0].runs;
      if (innings.runs === firstRuns) {
        match.resultText = 'Match Tied!';
      } else {
        const diff = firstRuns - innings.runs;
        match.resultText = `${match.innings[0].battingTeam} won by ${diff} run${diff === 1 ? '' : 's'}`;
      }
    }
  }

  return {
    match,
    ball,
    overCompleted,
    completedOverSummary,
    inningsCompleted,
    matchCompleted,
  };
}

export function buildMatchPayload(match) {
  const innings = match.innings[match.currentInningsIndex] || match.innings[0];
  const striker = innings.battingStats[innings.strikerIndex] || null;
  const nonStriker = innings.battingStats[innings.nonStrikerIndex] || null;
  const bowler = innings.bowlingStats[innings.bowlerIndex] || null;

  const legalBalls = innings.legalBalls;
  const oversStr = formatOvers(legalBalls);
  const crr = calcRunRate(innings.runs, legalBalls);
  const currentOverNumber = Math.floor(legalBalls / 6) + 1;

  // Next-over prediction target: always allow predicting the NEXT over not yet started.
  const predictionTargetOver = currentOverNumber + 1;
  const maxBalls = match.totalOvers * 6;
  const ballsRemaining = Math.max(0, maxBalls - legalBalls);
  const runsNeeded = match.target ? Math.max(0, match.target - innings.runs) : null;
  const requiredRunRate =
    match.target && ballsRemaining > 0
      ? Number(((runsNeeded * 6) / ballsRemaining).toFixed(2))
      : null;

  // Aggregate stats across innings
  const allOverSummaries = match.innings.flatMap((inn) => inn.overSummaries);
  const wicketsPerInnings = match.innings.map((inn) => ({
    innings: `Inn ${inn.inningsNumber} (${inn.battingCode})`,
    wickets: inn.wickets,
    runs: inn.runs,
  }));

  const currentOversChart = innings.overSummaries.map((ov) => ({
    over: `Ov ${ov.over}`,
    overNum: ov.over,
    runs: ov.runs,
    wickets: ov.wickets,
    totalRuns: ov.totalRunsAfter,
    runRate: calcRunRate(ov.totalRunsAfter, ov.over * 6),
    bowler: ov.bowler,
  }));

  // Include live in-progress over point for score progression chart
  if (innings.currentOverBalls.length > 0) {
    currentOversChart.push({
      over: `Ov ${currentOverNumber}*`,
      overNum: currentOverNumber,
      runs: bowler ? bowler.currentOverRuns : 0,
      wickets: innings.currentOverBalls.filter((b) => b === 'W').length,
      totalRuns: innings.runs,
      runRate: crr,
      bowler: bowler?.name || '',
    });
  }

  // Top scorer & best bowler across match
  const allBatters = match.innings.flatMap((inn) =>
    inn.battingStats.filter((b) => b.hasBatted || b.runs > 0 || b.balls > 0).map((b) => ({
      ...b,
      team: inn.battingTeam,
      teamCode: inn.battingCode,
      strikeRate: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(1)) : 0,
    }))
  );
  allBatters.sort((a, b) => b.runs - a.runs || a.balls - b.balls);

  const allBowlers = match.innings.flatMap((inn) =>
    inn.bowlingStats.filter((bw) => bw.balls > 0).map((bw) => ({
      ...bw,
      team: inn.bowlingTeam,
      teamCode: inn.bowlingCode,
      oversFormatted: formatOvers(bw.balls),
      economy: bw.balls > 0 ? Number(((bw.runs * 6) / bw.balls).toFixed(2)) : 0,
    }))
  );
  allBowlers.sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);

  const lastCompletedOver =
    innings.overSummaries.length > 0
      ? innings.overSummaries[innings.overSummaries.length - 1]
      : null;

  return {
    matchId: match.matchId,
    title: match.title,
    series: match.series,
    format: match.format,
    venue: match.venue,
    toss: match.toss,
    status: match.status,
    totalOvers: match.totalOvers,
    teams: match.teams,
    currentInningsIndex: match.currentInningsIndex,
    currentInningsNumber: innings.inningsNumber,
    target: match.target,
    runsNeeded,
    ballsRemaining,
    requiredRunRate,
    resultText: match.resultText,
    lastSeq: match.lastSeq,
    simulator: match.simulator,
    aiSummary: match.aiSummary,
    score: {
      battingTeam: innings.battingTeam,
      battingCode: innings.battingCode,
      bowlingTeam: innings.bowlingTeam,
      bowlingCode: innings.bowlingCode,
      runs: innings.runs,
      wickets: innings.wickets,
      legalBalls,
      overs: oversStr,
      runRate: crr,
      extras: innings.extras,
      currentOverNumber,
      predictionTargetOver,
      currentOverBalls: innings.currentOverBalls,
      lastCompletedOver,
    },
    activePlayers: {
      striker: striker
        ? {
            ...striker,
            strikeRate: striker.balls > 0 ? Number(((striker.runs * 100) / striker.balls).toFixed(1)) : 0,
          }
        : null,
      nonStriker: nonStriker
        ? {
            ...nonStriker,
            strikeRate: nonStriker.balls > 0 ? Number(((nonStriker.runs * 100) / nonStriker.balls).toFixed(1)) : 0,
          }
        : null,
      bowler: bowler
        ? {
            ...bowler,
            oversFormatted: formatOvers(bowler.balls),
            economy: bowler.balls > 0 ? Number(((bowler.runs * 6) / bowler.balls).toFixed(2)) : 0,
          }
        : null,
    },
    inningsSummary: match.innings.map((inn) => ({
      inningsNumber: inn.inningsNumber,
      battingTeam: inn.battingTeam,
      battingCode: inn.battingCode,
      bowlingTeam: inn.bowlingTeam,
      bowlingCode: inn.bowlingCode,
      runs: inn.runs,
      wickets: inn.wickets,
      overs: formatOvers(inn.legalBalls),
      legalBalls: inn.legalBalls,
      runRate: calcRunRate(inn.runs, inn.legalBalls),
      extras: inn.extras,
      fallOfWickets: inn.fallOfWickets,
      battingStats: inn.battingStats.map((b) => ({
        ...b,
        strikeRate: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(1)) : 0,
      })),
      bowlingStats: inn.bowlingStats.map((bw) => ({
        ...bw,
        oversFormatted: formatOvers(bw.balls),
        economy: bw.balls > 0 ? Number(((bw.runs * 6) / bw.balls).toFixed(2)) : 0,
      })),
    })),
    stats: {
      totalRuns: innings.runs,
      wickets: innings.wickets,
      overs: oversStr,
      legalBalls,
      runRate: crr,
      wicketsPerInnings,
      overChart: currentOversChart,
      allOverSummaries,
      topScorer: allBatters[0] || null,
      bestBowler: allBowlers[0] || null,
      lastOverRuns: lastCompletedOver ? lastCompletedOver.runs : 0,
      lastOverWickets: lastCompletedOver ? lastCompletedOver.wickets : 0,
    },
  };
}
