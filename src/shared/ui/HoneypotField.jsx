const honeypotStyle = {
  position: 'absolute',
  display: 'none',
};

export default function HoneypotField() {
  return (
    <input
      type="text"
      name="sb_contact_check"
      aria-hidden="true"
      tabIndex={-1}
      autoComplete="off"
      defaultValue=""
      style={honeypotStyle}
    />
  );
}
