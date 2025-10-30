using System.ComponentModel.DataAnnotations.Schema;

namespace PlcWebTestt.Model
{
    public class PlcTag
    {
        public int Id { get; set; }
        public string TagAciklama { get; set; } = string.Empty;
        public string OkunanDeger { get; set; } = string.Empty;
        public DateTime Timestamp { get; set; }

        [NotMapped]
        public string? DataType { get; set; }

        [NotMapped]
        public string? PlcIp { get; set; }

        [NotMapped]
        public string? Address { get; set; }

        [NotMapped]
        public string? YazilacakDeger { get; set; }

        [NotMapped]
        public bool Kaydet { get; set; }
    }
}
