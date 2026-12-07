const honeypotStyle = {
  position: 'absolute',
  left: '-10000px',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
};

export default function HoneypotField() {
  return (
    <input
      type="text"
      name="companyWebsite"
      aria-hidden="true"
      tabIndex={-1}
      autoComplete="off"
      defaultValue=""
      style={honeypotStyle}
    />
  );
}
