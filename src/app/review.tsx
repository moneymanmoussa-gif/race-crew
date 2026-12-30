import { useCallback, useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { Close } from '@/components/race-bits';
import { RaceMedal } from '@/components/race-medal';
import { Button, s, Screen, success, T, useColors } from '@/components/ui';
import { ask } from '@/lib/ask';
import { explain, rpc } from '@/lib/backend';
import { format, parse } from '@/lib/dates';
import { clock, RANKS, STANDARDS } from '@/lib/medals';
import { useStore } from '@/lib/store';
import { TYPES, type Claim } from '@/lib/types';

const REASONS = ['The name doesn’t match', 'The age doesn’t match', 'The time doesn’t match', 'The bib number doesn’t match', 'We couldn’t open the link'];

/** For reviewers: compare what people sent with the official result. */
export default function Review() {
  const { reviewMedal } = useStore();
  const [claims, setClaims] = useState<Claim[]>();
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      setClaims(await rpc<Claim[]>('results_to_check'));
      setError('');
    } catch (e) {
      setError(explain(e));
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  const decide = async (claim: Claim, ok: boolean, note: string | null) => {
    if (await reviewMedal(claim, ok, note)) success();
    await load();
  };
  return (
    <Screen sheet onRefresh={load}>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Results to check</T>
        <Close />
      </View>
      <T>Open the official result and compare every line. Approve it only if they all match.</T>
      {!!error && <T kind="bold">{error}</T>}
      {claims?.map((c) => <ClaimCard key={c.medal + c.sent} claim={c} decide={decide} />)}
      {claims?.length === 0 && <T kind="heading">All caught up</T>}
    </Screen>
  );
}

function ClaimCard({ claim: x, decide }: { claim: Claim; decide: (claim: Claim, ok: boolean, note: string | null) => Promise<void> }) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  const run = async (ok: boolean, note: string | null) => { setBusy(true); await decide(x, ok, note); setBusy(false); };
  const cut = x.field && x.goal > 2 ? STANDARDS[x.type]?.[x.field][x.goal - 2] : undefined;
  const lines: [string, string][] = [
    ['Name', x.name],
    ['Age on race day', String(x.age)],
    ['Time', clock(x.secs) || 'None given'],
    ['Bib', x.bib],
    ['Race', `${x.race}, ${format(parse(x.date), { month: 'short', day: 'numeric', year: 'numeric' })}`],
    ...(x.field ? [['Field', x.field === 'm' ? 'Men' : 'Women'] as [string, string]] : []),
  ];
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <RaceMedal type={x.type} name={x.race} date={x.date} rank={x.goal} size={56} strap={0.14} />
        <View style={s.flex}>
          <T kind="bold">{x.person} {x.goal > 2 ? `is going for ${RANKS[x.goal].toLowerCase()}` : 'wants this finish checked'}</T>
          <T kind="small">{TYPES[x.type].name}{cut ? `. Needs ${clock(cut)} or faster` : ''}</T>
        </View>
      </View>
      <View style={{ gap: 4 }}>
        {lines.map(([label, value]) => (
          <View key={label} style={s.between}>
            <T kind="small">{label}</T>
            <T kind="bold" style={[s.flex, { textAlign: 'right' }]} selectable>{value}</T>
          </View>
        ))}
      </View>
      {x.clash && <T kind="bold" color={c.red}>Another medal uses this bib for the same day. Check carefully that this is the right person.</T>}
      <Button quiet title={`Open ${x.link.replace(/^https?:\/\/(www\.)?/i, '').split(/[/?#]/)[0]}`} style={{ backgroundColor: c.bg }} onPress={() => { Linking.openURL(x.link).catch(() => {}); }} />
      <View style={s.pair}>
        <Button style={s.flex} title="It all matches" disabled={busy} onPress={() => { run(true, null); }} />
        <Button style={s.flex} quiet title="Doesn’t match" disabled={busy} onPress={() => ask('What doesn’t match?', 'They see this reason and can send it again.', REASONS.map((text) => ({ text, onPress: () => { run(false, text); } })))} />
      </View>
    </View>
  );
}
