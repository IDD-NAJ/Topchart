"use client";

import { useEffect,useRef,useState } from "react";
import useSWR from "swr";

interface Notification {
  id: string;
  type: "success" | "warning" | "info" | "error";
  title: string;
  message: string;
  is_read: boolean;
  action_url: string | null;
  created_at: string;
}

interface NotificationsResponse {
  success: boolean;
  notifications: Notification[];
  unreadCount: number;
}

const fetcher = async (url: string): Promise<NotificationsResponse> => {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) return { success: false, notifications: [], unreadCount: 0 };
  return res.json();
};

export function useNotifications() {
  const prevUnread = useRef<number>(0);
  const [hasNewNotifications, setHasNewNotifications] = useState(false);

  const { data, error, isLoading, mutate } = useSWR<NotificationsResponse>(
    "/api/notifications",
    fetcher,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 8_000,
      // Poll every 30s — snappy enough for real-time feel without hammering the server
      refreshInterval: 30_000,
    }
  );

  const notifications = data?.notifications || [];
  const unreadCount = data?.unreadCount || 0;

  // Track new unread arrivals so callers can react (e.g. play a sound / show a toast)
  useEffect(() => {
    setHasNewNotifications(unreadCount > prevUnread.current);
    prevUnread.current = unreadCount;
  }, [unreadCount]);

  const markAsRead = async (notificationId: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId }),
      credentials: "include",
    });
    mutate();
  };

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
      credentials: "include",
    });
    mutate();
  };

  const deleteNotification = async (notificationId: string) => {
    await fetch("/api/notifications", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId }),
      credentials: "include",
    });
    mutate();
  };

  return {
    notifications,
    unreadCount,
    hasNewNotifications,
    isLoading,
    error,
    markAsRead,
    markAllRead,
    deleteNotification,
    refresh: mutate,
  };
}

export type { Notification };
