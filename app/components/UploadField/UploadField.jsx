import { TextField, Button, Icon } from "@shopify/polaris";
import { UploadIcon } from "@shopify/polaris-icons";
import { useT } from "../../i18n";

const UploadField = ({
  label,
  value,
  onChange,
  onPick,
  pickLabel,
  required = false,
  disabled = false,
}) => {
  const t = useT("controls");
  return (
    <div>
      <TextField
        label={label}
        value={value ?? ""}
        onChange={onChange}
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
