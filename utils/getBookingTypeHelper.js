const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
 
const formatTime = (date) =>
  new Date(date).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
 
const isToday = (date) => {
  const today = new Date();
  const d = new Date(date);
  return (
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  );
};
 
const formatBookingDateTime = (date) => {
  if (!date) return "Not specified";
  const d = new Date(date);
  return isToday(d)
    ? `Today, ${formatTime(d)}`
    : `${formatDate(d)}, ${formatTime(d)}`;
};

module.exports = {
  formatDate,
  formatTime,
  isToday,
  formatBookingDateTime,
};
