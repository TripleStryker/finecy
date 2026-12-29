// Changes the month from YYYY-MM to a readable name
export default function formatMonth(month: string) {
  return new Date(`${month}-01T12:00`).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });
}
