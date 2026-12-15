/**
 * Quick Move Rwanda — Expo (React Native) entry point.
 *
 * Minimal browse-first shell wired to the shared @qmr/api-client:
 * listings list → detail. Reuses the same backend and DTOs as web.
 * Expand with expo-router screens / NativeWind as the product grows.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useQuery, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api, productApi, tokenStore } from '@qmr/api-client';
import type { Product } from '@qmr/shared-types';
import { formatCompactPrice } from '@qmr/shared-utils';
import { formatLocation } from '@qmr/business-logic';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
});

// Point the shared client at the API (LAN IP on a real device, localhost on emulator).
api.setBaseUrl('http://10.0.2.2:4000/api');

function productImage(product: Product): string {
  const image = (product.images ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder)[0];
  return image?.url || `http://10.0.2.2:4000/api/placeholder/${product.slug || product.id}.svg`;
}

function normalizePhone(raw: string | null | undefined): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('250')) return digits;
  if (digits.startsWith('0')) return `250${digits.slice(1)}`;
  if (digits.length === 9) return `250${digits}`;
  return digits;
}

function ListingCard({ product, onPress }: { product: Product; onPress: (p: Product) => void }) {
  return (
    <Pressable style={styles.card} onPress={() => onPress(product)} accessibilityRole="button">
      <Image source={{ uri: productImage(product) }} style={styles.cardImage} resizeMode="cover" />
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {product.title}
        </Text>
        <Text style={styles.cardMeta} numberOfLines={1}>
          {formatLocation(product)}
        </Text>
        <Text style={styles.cardPrice}>{formatCompactPrice(product.price)}</Text>
      </View>
    </Pressable>
  );
}

function DetailScreen({ product, onBack }: { product: Product; onBack: () => void }) {
  const phone = normalizePhone(product.contactPhone);
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.detailContent}>
        <TouchableOpacity onPress={onBack} accessibilityRole="button" style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Image source={{ uri: productImage(product) }} style={styles.detailImage} resizeMode="cover" />
        <Text style={styles.detailTitle}>{product.title}</Text>
        <Text style={styles.cardMeta}>{formatLocation(product)}</Text>
        <Text style={styles.detailPrice}>{formatCompactPrice(product.price)}</Text>
        <Text style={styles.detailDesc}>{product.description}</Text>
        {phone ? (
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.actionButton, styles.callButton]}
              onPress={() => Linking.openURL(`tel:+${phone}`)}
              accessibilityRole="button"
            >
              <Text style={styles.actionText}>Call seller</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.whatsappButton]}
              onPress={() =>
                Linking.openURL(
                  `https://wa.me/${phone}?text=${encodeURIComponent(
                    `Hello, I'm interested in "${product.title}" on Quick Move Rwanda.`,
                  )}`,
                )
              }
              accessibilityRole="button"
            >
              <Text style={styles.actionText}>WhatsApp</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function HomeScreen() {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [selected, setSelected] = useState<Product | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const products = useQuery({
    queryKey: ['mobile-products', debounced],
    queryFn: () => productApi.list({ q: debounced || undefined, pageSize: 20, sort: 'newest' }),
  });

  const open = useCallback((p: Product) => {
    setSelected(p);
    productApi.visit(p.id).catch(() => undefined);
  }, []);

  if (selected) return <DetailScreen product={selected} onBack={() => setSelected(null)} />;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.logo}>Quick Move Rwanda</Text>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search houses, cars, land…"
          style={styles.search}
          returnKeyType="search"
          accessibilityLabel="Search listings"
        />
      </View>
      {products.isLoading ? (
        <ActivityIndicator size="large" color="#f96818" style={{ marginTop: 48 }} />
      ) : products.isError ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Could not load listings</Text>
          <Text style={styles.cardMeta}>Check the API is running, then pull to retry.</Text>
          <TouchableOpacity style={styles.retry} onPress={() => products.refetch()}>
            <Text style={styles.actionText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={products.data?.items ?? []}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <ListingCard product={item} onPress={open} />}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No listings found</Text>
              <Text style={styles.cardMeta}>Try a different search.</Text>
            </View>
          }
          refreshing={products.isFetching}
          onRefresh={() => products.refetch()}
        />
      )}
    </SafeAreaView>
  );
}

export default function App() {
  useEffect(() => {
    // Refresh-token cookie flow is web-only; mobile keeps the access token in memory/storage via tokenStore.
    void tokenStore.get();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <HomeScreen />
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, backgroundColor: '#0d1f40' },
  logo: { color: '#fff', fontSize: 20, fontWeight: '700' },
  search: {
    marginTop: 12,
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
  },
  list: { padding: 16, gap: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  cardImage: { width: '100%', height: 180 },
  cardBody: { padding: 14 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  cardMeta: { marginTop: 4, fontSize: 13, color: '#64748b' },
  cardPrice: { marginTop: 8, fontSize: 17, fontWeight: '700', color: '#0d1f40' },
  empty: { padding: 32, alignItems: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: '#0f172a' },
  retry: { marginTop: 16, backgroundColor: '#f96818', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  backButton: { paddingVertical: 8 },
  backText: { fontSize: 16, fontWeight: '600', color: '#f96818' },
  detailContent: { padding: 16 },
  detailImage: { width: '100%', height: 260, borderRadius: 12 },
  detailTitle: { marginTop: 16, fontSize: 24, fontWeight: '700', color: '#0f172a' },
  detailPrice: { marginTop: 8, fontSize: 20, fontWeight: '700', color: '#0d1f40' },
  detailDesc: { marginTop: 12, fontSize: 15, lineHeight: 22, color: '#334155' },
  actions: { flexDirection: 'row', gap: 12, marginTop: 20 },
  actionButton: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  callButton: { backgroundColor: '#0d1f40' },
  whatsappButton: { backgroundColor: '#25D366' },
  actionText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});