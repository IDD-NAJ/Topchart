/**
 * Format delivery time as relative time (e.g., "In ~2 hours", "Today", "Tomorrow")
 */
export function formatDeliveryTime(deliveryAt: string | Date | null | undefined): string | null {
  if (!deliveryAt) return null;

  const deliveryDate = typeof deliveryAt === 'string' ? new Date(deliveryAt) : deliveryAt;
  const now = new Date();
  
  // Reset to start of day for comparison
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const delivery = new Date(deliveryDate.getFullYear(), deliveryDate.getMonth(), deliveryDate.getDate());
  
  const diffTime = delivery.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) {
    return 'Overdue'; // Should not happen for future deliveries
  }
  
  if (diffDays === 0) {
    // Today - show hours if within 24h
    const hoursUntilDelivery = Math.floor((deliveryDate.getTime() - now.getTime()) / (1000 * 60 * 60));
    if (hoursUntilDelivery > 0) {
      return `In ~${hoursUntilDelivery}h`;
    }
    return 'Today';
  }
  
  if (diffDays === 1) {
    return 'Tomorrow';
  }
  
  if (diffDays <= 7) {
    return `In ${diffDays} days`;
  }
  
  return deliveryDate.toLocaleDateString('en-GB', { 
    month: 'short', 
    day: 'numeric'
  });
}
