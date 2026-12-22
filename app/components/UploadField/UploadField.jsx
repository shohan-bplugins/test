import { TextField, Button, Icon } from "@shopify/polaris";
import { UploadIcon } from "@shopify/polaris-icons";
import { useT } from "../../i18n";

const UploadField = ({
  label,
  value,
  onChange,
  onPick,
  pickLabel,
  placeholder,
  required = false,
  disabled = false,
  labelHidden = false,
}) => {
  const t = useT("controls");
  return (
    <div>
      <TextField
        label={label}
        labelHidden={labelHidden}
        value={value ?? ""}
        onChange={onChange}
        placeholder={placeholder}
        requiredIndicator={required}
        disabled={disabled}
        autoComplete="off"
        connectedRight={
          <Button
            icon={<Icon source={UploadIcon} />}
            accessibilityLabel={pickLabel || t("upload.choose", { label })}
            disabled={disabled}
            onClick={onPick}
          />
        }
      />
    </div>
  );
};

export default UploadField;
