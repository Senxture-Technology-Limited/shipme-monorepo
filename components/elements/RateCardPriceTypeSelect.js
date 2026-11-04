import { Select } from "antd";

export const RATE_CARD_PRICE_TYPE_PERCENTAGE = "percentage";

export default function RateCardPriceTypeSelect({ value, currency, onChange }) {
  return (
    <Select
      size="small"
      bordered={false}
      value={value === RATE_CARD_PRICE_TYPE_PERCENTAGE ? RATE_CARD_PRICE_TYPE_PERCENTAGE : "fixed"}
      popupMatchSelectWidth={false}
      options={[
        { value: "fixed", label: currency || "Fixed" },
        { value: RATE_CARD_PRICE_TYPE_PERCENTAGE, label: "%" },
      ]}
      onChange={(nextValue) => onChange(nextValue === RATE_CARD_PRICE_TYPE_PERCENTAGE ? RATE_CARD_PRICE_TYPE_PERCENTAGE : null)}
    />
  );
}
