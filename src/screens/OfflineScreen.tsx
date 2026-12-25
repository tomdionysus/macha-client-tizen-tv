import { useEffect, useState } from 'react';
import { Image, Text, View, type Style } from '../components/primitives';
import { Button } from '../components/Button';
import { tvFocus } from '../hooks/tvFocus';
import { getBootstrapEndpoints, getDiscoveredEndpoints } from '../state/client';
import { machaIconUrl } from '../uiAssets';
import { colour, font, rem, type } from '../styles/theme';

export const OFFLINE_SCOPE = 'offline';

/**
 * No session could be had and core saw no node refuse one. Not a login:
 * signing in needs a node too. Never says the servers were silent: to a
 * browser a certificate the set will not trust looks the same, and the Android
 * client's native check of each address has no equal here. So it shows the
 * addresses, and offers Settings, where they are changed. Core retries on its
 * own timer and the screen goes away when a node gives a session.
 */
export function OfflineScreen({
  onOpenSettings,
}: {
  onOpenSettings?: () => void;
}): React.JSX.Element {
  useEffect(() => {
    tvFocus.pushScope(OFFLINE_SCOPE);
    return () => tvFocus.popScope(OFFLINE_SCOPE);
  }, []);

  const [addresses] = useState(() => [...new Set([...getBootstrapEndpoints(), ...getDiscoveredEndpoints()])]);

  return (
    <View style={styles.page}>
      <Image source={machaIconUrl} style={styles.logo} resizeMode="contain" />
      <Text style={styles.title}>Can’t connect to Macha</Text>
      <Text style={styles.blurb}>
        {addresses.length === 0
          ? 'This television has no server addresses set.'
          : 'This television couldn’t connect to any of its server addresses. It keeps trying on its own.'}
      </Text>
      {addresses.map((address) => (
        <Text key={address} style={styles.address}>
          {address}
        </Text>
      ))}
      {onOpenSettings ? (
        <Button label="Server settings" onSelect={onOpenSettings} scope={OFFLINE_SCOPE} defaultFocus style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = {
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colour.background,
    paddingLeft: rem(3),
    paddingRight: rem(3),
  },
  logo: {
    width: rem(4),
    height: rem(4),
    marginBottom: rem(1),
    opacity: 0.5,
  },
  title: {
    color: colour.text,
    fontSize: type.h2,
    fontWeight: font.weightSemibold,
  },
  blurb: {
    color: colour.textDim,
    fontSize: type.body,
    marginTop: rem(0.4),
    marginBottom: rem(1),
    textAlign: 'center',
    maxWidth: rem(30),
  },
  address: {
    color: colour.text,
    fontSize: type.body,
    marginBottom: rem(0.4),
  },
  action: {
    marginTop: rem(1),
  },
} satisfies Record<string, Style>;
