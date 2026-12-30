import { useState } from 'react';
import { View } from 'react-native';

import { Close } from '@/components/race-bits';
import { Button, s, Screen, T } from '@/components/ui';
import { PACKAGES } from '@/lib/licenses';

const THANKS = [
  ['Letters', 'Barlow Condensed by Jeremy Tribby and the Barlow Project Authors. On the medals also Alfa Slab One by the Alfa Slab One Project Authors, Rye and Limelight by Sorkin Type Co, Cinzel by the Cinzel Project Authors, and Lilita One by Juan Montoreano. All under the SIL Open Font License 1.1 (openfontlicense.org). Symbols by Apple on iPhone, and Material Symbols by Google elsewhere, under the Apache License 2.0.'],
  ['Maps', 'Apple Maps on iPhone. The map on shared pictures comes from Natural Earth, which is in the public domain. City names and positions come from Natural Earth and from GeoNames (geonames.org), under the Creative Commons Attribution 4.0 license.'],
  ['Word filter', 'Starts from the List of Dirty, Naughty, Obscene, and Otherwise Bad Words by Shutterstock and contributors, under the Creative Commons Attribution 4.0 license.'],
] as const;
const MIT = 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the “Software”), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';
const ISC = 'Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.\n\nTHE SOFTWARE IS PROVIDED “AS IS” AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.';

/** The people whose work is inside the app. Their licenses ask for this page. */
export default function Credits() {
  const [all, setAll] = useState(false);
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Credits</T>
        <Close />
      </View>
      {THANKS.map(([title, text]) => <View key={title}><T kind="sub">{title}</T><T>{text}</T></View>)}
      <View><T kind="sub">Open source</T><T>Race Crew is built with free software by {PACKAGES.reduce((n, [, list]) => n + list.length, 0)} projects. Thank you.</T></View>
      {!all && <Button quiet title="See them, with their licenses" onPress={() => setAll(true)} />}
      {all && PACKAGES.map(([license, list]) => (
        <View key={license} style={{ gap: 6 }}>
          <T kind="heading">{license}</T>
          {list.map(([name, notice]) => <T key={name} kind="small"><T kind="small" style={{ fontWeight: '600' }}>{name}</T>{`\n${notice}`}</T>)}
          {/MIT/.test(license) && <T kind="small">{MIT}</T>}
          {license === 'ISC' && <T kind="small">{ISC}</T>}
        </View>
      ))}
    </Screen>
  );
}
