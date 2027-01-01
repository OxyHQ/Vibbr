import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ECOSYSTEM_LINKS } from '@/lib/config';

/**
 * The footer of the web app: plain, followable links to the rest of the Oxy ecosystem. They are
 * the same two the served home page carries (`worker/document.js`), so they are present before
 * and after the app mounts.
 */
export function EcosystemFooter() {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="none"
      aria-label={t('footer.ecosystem')}
      className="flex-row flex-wrap items-center justify-center gap-x-6 gap-y-2 p-6"
    >
      <Link href={ECOSYSTEM_LINKS.mention} className="text-sm text-muted-foreground">
        {t('footer.mention')}
      </Link>
      <Link href={ECOSYSTEM_LINKS.oxy} className="text-sm text-muted-foreground">
        {t('footer.builtByOxy')}
      </Link>
    </View>
  );
}
